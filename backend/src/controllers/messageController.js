
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const Feedback = require("../models/Feedback");

const { generateAIResponse } = require("../services/geminiService");
const {
  generateConversationSummary,
} = require("../services/conversationMemoryService");

const { getIO } = require("../config/socket");

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const ACTIVE_CONTEXT_LIMIT = 20;
const SUMMARY_BATCH_SIZE = 10;
const MAX_TOTAL_ATTACHMENT_SIZE = 25 * 1024 * 1024;

const UPLOAD_DIRECTORY = path.join(__dirname, "../../uploads");

// Emit real-time events without interrupting API operations.
const emitConversationEvent = (conversationId, event, data) => {
  try {
    getIO()
      .to(`conversation:${conversationId}`)
      .emit(event, data);
  } catch (error) {
    console.error("Socket.io event emission failed:", error.message);
  }
};

// Delete physical files safely.
const deleteAttachmentFiles = (attachments = []) => {
  for (const attachment of attachments) {
    if (!attachment.filename) continue;

    const filePath = path.join(
      UPLOAD_DIRECTORY,
      path.basename(attachment.filename)
    );

    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (error) {
      console.error("Attachment cleanup failed:", error.message);
    }
  }
};

// Delete files uploaded during a request if the request fails.
const deleteRequestFiles = (files = []) => {
  deleteAttachmentFiles(
    files.map((file) => ({ filename: file.filename }))
  );
};

// Convert Multer files into MongoDB attachment metadata.
const prepareAttachmentMetadata = (files = []) => {
  return files.map((file) => ({
    originalName: file.originalname,
    filename: file.filename,
    url: `/uploads/${encodeURIComponent(file.filename)}`,
    mimeType: file.mimetype,
    size: file.size,
  }));
};

// Validate uploaded files and total attachment size.
const validateAttachments = (files = []) => {
  if (files.length > 5) {
    return "You can upload a maximum of 5 files per message.";
  }

  const totalSize = files.reduce(
    (total, file) => total + file.size,
    0
  );

  if (totalSize > MAX_TOTAL_ATTACHMENT_SIZE) {
    return "The combined attachment size cannot exceed 25 MB.";
  }

  return null;
};

// Clear stored memory when conversation history changes.
const invalidateConversationSummary = async (conversation) => {
  conversation.summary = "";
  conversation.summaryUpdatedAt = null;
  conversation.summaryThroughMessage = null;

  await conversation.save();
};

// Update persistent conversation memory.
const updateConversationSummary = async (conversation) => {
  try {
    const totalMessages = await Message.countDocuments({
      conversation: conversation._id,
    });

    const olderMessageCount = totalMessages - ACTIVE_CONTEXT_LIMIT;

    if (olderMessageCount < SUMMARY_BATCH_SIZE) {
      return;
    }

    const olderMessages = await Message.find({
      conversation: conversation._id,
    })
      .sort({ createdAt: 1, _id: 1 })
      .limit(olderMessageCount)
      .select("_id sender content createdAt")
      .lean();

    let startIndex = 0;

    if (conversation.summaryThroughMessage) {
      const cursorIndex = olderMessages.findIndex(
        (message) =>
          message._id.toString() ===
          conversation.summaryThroughMessage.toString()
      );

      if (cursorIndex === -1) {
        conversation.summary = "";
        conversation.summaryUpdatedAt = null;
        conversation.summaryThroughMessage = null;
      } else {
        startIndex = cursorIndex + 1;
      }
    }

    const unsummarizedMessages = olderMessages.slice(startIndex);

    if (unsummarizedMessages.length < SUMMARY_BATCH_SIZE) {
      return;
    }

    const messagesToSummarize = unsummarizedMessages.slice(
      0,
      SUMMARY_BATCH_SIZE
    );

    const updatedSummary = await generateConversationSummary(
      conversation.summary,
      messagesToSummarize
    );

    conversation.summary = updatedSummary;
    conversation.summaryUpdatedAt = new Date();

    conversation.summaryThroughMessage =
      messagesToSummarize[messagesToSummarize.length - 1]._id;

    await conversation.save();

    console.log(`Conversation memory updated: ${conversation._id}`);
  } catch (error) {
    console.error(
      "Conversation memory update failed:",
      error.message
    );
  }
};

// Get paginated messages in a conversation.
const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const { page = "1", limit = "20" } = req.query;

    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      !Number.isInteger(pageNumber) ||
      pageNumber < 1 ||
      !Number.isInteger(limitNumber) ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Page must be a positive integer and limit must be between 1 and 100",
      });
    }

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const filter = {
      conversation: conversation._id,
    };

    const skip = (pageNumber - 1) * limitNumber;

    const [messages, totalMessages] = await Promise.all([
      Message.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limitNumber),
      Message.countDocuments(filter),
    ]);

    messages.reverse();

    const totalPages = Math.ceil(totalMessages / limitNumber);

    return res.status(200).json({
      success: true,
      pagination: {
        currentPage: pageNumber,
        limit: limitNumber,
        totalMessages,
        totalPages,
        hasNextPage: pageNumber < totalPages,
        hasPreviousPage: pageNumber > 1 && totalPages > 0,
      },
      count: messages.length,
      messages,
    });
  } catch (error) {
    next(error);
  }
};

// Generate AI response using saved memory, recent history and current attachments.
const generateConversationResponse = async (
  conversationId,
  currentAttachments = []
) => {
  const conversation = await Conversation.findById(conversationId);

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  const previousMessages = await Message.find({
    conversation: conversationId,
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(ACTIVE_CONTEXT_LIMIT)
    .select("sender content");

  previousMessages.reverse();

  const conversationHistory = previousMessages.map((message) => ({
    role: message.sender === "user" ? "User" : "Assistant",
    content: message.content,
  }));

  const prompt = [
    "You are a helpful, friendly AI assistant.",
    "Answer the user's questions clearly and accurately.",
    "Use the saved conversation memory to understand older context.",
    "Use recent messages to understand the current discussion.",
    "If the user attached images, inspect them carefully and use them to answer.",
    "If information is not available, do not invent it.",
    "",
    "Saved conversation memory:",
    conversation.summary || "No earlier conversation summary available.",
    "",
    "Recent conversation:",
    ...conversationHistory.map(
      (message) => `${message.role}: ${message.content}`
    ),
    "",
    "Assistant:",
  ].join("\n");

  const imageAttachments = [];

  for (const attachment of currentAttachments) {
    if (!attachment.mimeType?.startsWith("image/")) {
      continue;
    }

    const filePath = path.join(
      UPLOAD_DIRECTORY,
      path.basename(attachment.filename)
    );

    if (!fs.existsSync(filePath)) {
      throw new Error(
        `Uploaded image could not be found: ${attachment.originalName}`
      );
    }

    const fileBuffer = fs.readFileSync(filePath);

    imageAttachments.push({
      mimeType: attachment.mimeType,
      data: fileBuffer.toString("base64"),
    });
  }

  return generateAIResponse(prompt, imageAttachments);
};

// Save user message and generate AI response.
const createMessage = async (req, res, next) => {
  const uploadedFiles = req.files || [];

  try {
    const { content = "" } = req.body;
    const { conversationId } = req.params;

    const validationError = validateAttachments(uploadedFiles);

    if (validationError) {
      deleteRequestFiles(uploadedFiles);

      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (
      typeof content !== "string" ||
      (!content.trim() && uploadedFiles.length === 0)
    ) {
      deleteRequestFiles(uploadedFiles);

      return res.status(400).json({
        success: false,
        message: "Enter a message or attach at least one file.",
      });
    }

    if (!mongoose.isValidObjectId(conversationId)) {
      deleteRequestFiles(uploadedFiles);

      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      user: req.user._id,
    });

    if (!conversation) {
      deleteRequestFiles(uploadedFiles);

      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const attachments = prepareAttachmentMetadata(uploadedFiles);

    const userMessage = await Message.create({
      conversation: conversation._id,
      sender: "user",
      content: typeof content === "string" ? content.trim() : "",
      attachments,
      status: "sent",
    });

    conversation.lastMessageAt = new Date();
    await conversation.save();

    emitConversationEvent(conversation._id, "message:new", {
      message: userMessage,
    });

    await updateConversationSummary(conversation);

    let aiResponse;

    try {
      aiResponse = await generateConversationResponse(
        conversation._id,
        attachments
      );
    } catch (aiError) {
      console.error("AI response generation failed:", aiError.message);

      return res.status(502).json({
        success: false,
        message:
          "Your message and attachments were saved, but the AI could not generate a response. Please try again.",
        userMessage,
      });
    }

    const assistantMessage = await Message.create({
      conversation: conversation._id,
      sender: "assistant",
      content: aiResponse,
      status: "sent",
      model: GEMINI_MODEL,
    });

    conversation.lastMessageAt = new Date();
    await conversation.save();

    emitConversationEvent(conversation._id, "message:new", {
      message: assistantMessage,
    });

    return res.status(201).json({
      success: true,
      message: "AI response generated successfully",
      data: {
        userMessage,
        assistantMessage,
      },
    });
  } catch (error) {
    // Only clean up files if the user message was not saved.
    // Once saved, retain files so the message's attachments remain available.
    const savedMessageExists = await Message.exists({
      conversation: req.params.conversationId,
      sender: "user",
      "attachments.filename": {
        $in: uploadedFiles.map((file) => file.filename),
      },
    }).catch(() => false);

    if (!savedMessageExists) {
      deleteRequestFiles(uploadedFiles);
    }

    next(error);
  }
};

// Edit a user message and regenerate AI response.
const editMessage = async (req, res, next) => {
  try {
    const { conversationId, messageId } = req.params;
    const { content } = req.body;

    if (
      !mongoose.isValidObjectId(conversationId) ||
      !mongoose.isValidObjectId(messageId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID or message ID",
      });
    }

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message content is required",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const userMessage = await Message.findOne({
      _id: messageId,
      conversation: conversation._id,
    });

    if (!userMessage) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    if (userMessage.sender !== "user") {
      return res.status(403).json({
        success: false,
        message: "Only your own messages can be edited",
      });
    }

    const editedContent = content.trim();

    if (userMessage.content === editedContent) {
      return res.status(400).json({
        success: false,
        message: "The new message is identical to the existing message",
      });
    }

    const laterMessages = await Message.find({
      conversation: conversation._id,
      $or: [
        { createdAt: { $gt: userMessage.createdAt } },
        {
          createdAt: userMessage.createdAt,
          _id: { $gt: userMessage._id },
        },
      ],
    }).select("_id attachments");

    const laterMessageIds = laterMessages.map(
      (message) => message._id
    );

    if (laterMessageIds.length > 0) {
      await Feedback.deleteMany({
        message: { $in: laterMessageIds },
      });

      await Message.deleteMany({
        _id: { $in: laterMessageIds },
      });

      laterMessages.forEach((message) =>
        deleteAttachmentFiles(message.attachments)
      );

      emitConversationEvent(conversation._id, "messages:deleted", {
        messageIds: laterMessageIds.map((id) => id.toString()),
      });
    }

    userMessage.content = editedContent;
    userMessage.status = "sent";
    await userMessage.save();

    conversation.lastMessageAt = new Date();
    await conversation.save();

    await invalidateConversationSummary(conversation);

    emitConversationEvent(conversation._id, "message:updated", {
      message: userMessage,
    });

    let aiResponse;

    try {
      await updateConversationSummary(conversation);
      aiResponse = await generateConversationResponse(
        conversation._id,
        userMessage.attachments
      );
    } catch (aiError) {
      console.error("AI regeneration failed:", aiError.message);

      return res.status(502).json({
        success: false,
        message:
          "Your message was updated, but the AI could not generate a new response. Please try again.",
        userMessage,
      });
    }

    const assistantMessage = await Message.create({
      conversation: conversation._id,
      sender: "assistant",
      content: aiResponse,
      status: "sent",
      model: GEMINI_MODEL,
    });

    conversation.lastMessageAt = new Date();
    await conversation.save();

    emitConversationEvent(conversation._id, "message:new", {
      message: assistantMessage,
    });

    return res.status(200).json({
      success: true,
      message: "Message updated and AI response regenerated successfully",
      data: {
        userMessage,
        assistantMessage,
        removedLaterMessages: laterMessageIds.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Delete a message and its associated AI response.
const deleteMessage = async (req, res, next) => {
  try {
    const { conversationId, messageId } = req.params;

    if (
      !mongoose.isValidObjectId(conversationId) ||
      !mongoose.isValidObjectId(messageId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID or message ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      conversation: conversation._id,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const messagesToDelete = [message];

    if (message.sender === "user") {
      const nextMessage = await Message.findOne({
        conversation: conversation._id,
        $or: [
          { createdAt: { $gt: message.createdAt } },
          {
            createdAt: message.createdAt,
            _id: { $gt: message._id },
          },
        ],
      }).sort({ createdAt: 1, _id: 1 });

      if (nextMessage && nextMessage.sender === "assistant") {
        messagesToDelete.push(nextMessage);
      }
    }

    const messageIds = messagesToDelete.map(
      (item) => item._id
    );

    await Feedback.deleteMany({
      message: { $in: messageIds },
    });

    await Message.deleteMany({
      _id: { $in: messageIds },
      conversation: conversation._id,
    });

    // Remove physical attachment files for deleted messages.
    messagesToDelete.forEach((item) =>
      deleteAttachmentFiles(item.attachments)
    );

    await invalidateConversationSummary(conversation);

    const latestMessage = await Message.findOne({
      conversation: conversation._id,
    }).sort({ createdAt: -1, _id: -1 });

    conversation.lastMessageAt = latestMessage
      ? latestMessage.createdAt
      : conversation.createdAt;

    await conversation.save();

    const deletedMessageIds = messageIds.map(
      (id) => id.toString()
    );

    emitConversationEvent(conversation._id, "messages:deleted", {
      messageIds: deletedMessageIds,
    });

    for (const deletedId of deletedMessageIds) {
      emitConversationEvent(conversation._id, "message:deleted", {
        messageId: deletedId,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message and associated AI response deleted successfully",
      deletedMessageId: messageId,
      deletedMessageIds,
      deletedCount: deletedMessageIds.length,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMessages,
  createMessage,
  editMessage,
  deleteMessage,
};