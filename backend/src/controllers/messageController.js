const mongoose = require("mongoose");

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

// Emit real-time events without interrupting API operations
const emitConversationEvent = (conversationId, event, data) => {
  try {
    getIO()
      .to(`conversation:${conversationId}`)
      .emit(event, data);
  } catch (error) {
    console.error("Socket.io event emission failed:", error.message);
  }
};

// Clear stored memory when conversation history changes
const invalidateConversationSummary = async (conversation) => {
  conversation.summary = "";
  conversation.summaryUpdatedAt = null;
  conversation.summaryThroughMessage = null;

  await conversation.save();
};

// Update persistent conversation memory
const updateConversationSummary = async (conversation) => {
  try {
    const totalMessages = await Message.countDocuments({
      conversation: conversation._id,
    });

    // Keep the latest 20 messages as active context
    const olderMessageCount = totalMessages - ACTIVE_CONTEXT_LIMIT;

    if (olderMessageCount < SUMMARY_BATCH_SIZE) {
      return;
    }

    // Fetch messages older than the active context window
    const olderMessages = await Message.find({
      conversation: conversation._id,
    })
      .sort({ createdAt: 1, _id: 1 })
      .limit(olderMessageCount)
      .select("_id sender content createdAt")
      .lean();

    let startIndex = 0;

    // Continue from the last summarized message
    if (conversation.summaryThroughMessage) {
      const cursorIndex = olderMessages.findIndex(
        (message) =>
          message._id.toString() ===
          conversation.summaryThroughMessage.toString()
      );

      if (cursorIndex === -1) {
        // The saved cursor no longer exists, so rebuild memory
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

    // Summarize a batch of older messages
    const messagesToSummarize = unsummarizedMessages.slice(
      0,
      SUMMARY_BATCH_SIZE
    );

    const updatedSummary = await generateConversationSummary(
      conversation.summary,
      messagesToSummarize
    );

    // Save the updated summary and cursor
    conversation.summary = updatedSummary;
    conversation.summaryUpdatedAt = new Date();

    conversation.summaryThroughMessage =
      messagesToSummarize[messagesToSummarize.length - 1]._id;

    await conversation.save();

    console.log(
      `Conversation memory updated: ${conversation._id}`
    );
  } catch (error) {
    // Memory failure should not stop normal chat responses
    console.error(
      "Conversation memory update failed:",
      error.message
    );
  }
};

// Get paginated messages in a conversation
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

// Generate AI response using saved memory and recent conversation history
const generateConversationResponse = async (conversationId) => {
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

  return generateAIResponse(prompt);
};

// Save user message and generate AI response
const createMessage = async (req, res, next) => {
  try {
    const { content } = req.body;
    const { conversationId } = req.params;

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

    const userMessage = await Message.create({
      conversation: conversation._id,
      sender: "user",
      content: content.trim(),
      status: "sent",
    });

    conversation.lastMessageAt = new Date();
    await conversation.save();

    // Notify connected clients about the new user message
    emitConversationEvent(conversation._id, "message:new", {
      message: userMessage,
    });

    // Update long-term memory before generating the response
    await updateConversationSummary(conversation);

    let aiResponse;

    try {
      aiResponse = await generateConversationResponse(conversation._id);
    } catch (aiError) {
      console.error("AI response generation failed:", aiError.message);

      return res.status(502).json({
        success: false,
        message:
          "Your message was saved, but the AI could not generate a response. Please try again.",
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

    // Notify connected clients about the AI response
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
    next(error);
  }
};

// Edit a user message and regenerate AI response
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

    // Remove messages created after the edited message
    const laterMessages = await Message.find({
      conversation: conversation._id,
      $or: [
        { createdAt: { $gt: userMessage.createdAt } },
        {
          createdAt: userMessage.createdAt,
          _id: { $gt: userMessage._id },
        },
      ],
    }).select("_id");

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

      // Notify connected clients that later messages were removed
      emitConversationEvent(conversation._id, "messages:deleted", {
        messageIds: laterMessageIds.map((id) => id.toString()),
      });
    }

    userMessage.content = editedContent;
    userMessage.status = "sent";
    await userMessage.save();

    conversation.lastMessageAt = new Date();
    await conversation.save();

    // Clear potentially outdated memory after editing history
    await invalidateConversationSummary(conversation);

    // Notify connected clients about the edited message
    emitConversationEvent(conversation._id, "message:updated", {
      message: userMessage,
    });

    let aiResponse;

    try {
      await updateConversationSummary(conversation);
      aiResponse = await generateConversationResponse(conversation._id);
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

    // Notify connected clients about the regenerated AI response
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

// Delete an individual message

// Delete a message and its associated AI response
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

    // Start with the selected message
    const messagesToDelete = [message];

    // If deleting a user message, also find its immediately
    // following assistant response, if one exists.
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

    // Delete feedback associated with all affected messages
    await Feedback.deleteMany({
      message: { $in: messageIds },
    });

    // Delete the selected message and its paired AI response
    await Message.deleteMany({
      _id: { $in: messageIds },
      conversation: conversation._id,
    });

    // Clear potentially outdated conversation memory
    await invalidateConversationSummary(conversation);

    // Recalculate the conversation's latest message timestamp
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

    // Notify clients about deleted messages
    emitConversationEvent(conversation._id, "messages:deleted", {
      messageIds: deletedMessageIds,
    });

    // Preserve the existing single-message event for compatibility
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