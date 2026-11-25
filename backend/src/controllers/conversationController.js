const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Feedback = require("../models/Feedback");

// Create a new conversation
const createConversation = async (req, res, next) => {
  try {
    const { title } = req.body;

    const conversation = await Conversation.create({
      user: req.user._id,
      title:
        typeof title === "string" && title.trim()
          ? title.trim()
          : "New Chat",
    });

    return res.status(201).json({
      success: true,
      message: "Conversation created successfully",
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

// Get conversations with pagination and optional archive filtering
const getConversations = async (req, res, next) => {
  try {
    const { isArchived, page = "1", limit = "10" } = req.query;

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

    const filter = {
      user: req.user._id,
    };

    if (isArchived !== undefined) {
      if (isArchived !== "true" && isArchived !== "false") {
        return res.status(400).json({
          success: false,
          message: "isArchived must be true or false",
        });
      }

      filter.isArchived = isArchived === "true";
    }

    const skip = (pageNumber - 1) * limitNumber;

    const [conversations, totalConversations] = await Promise.all([
      Conversation.find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limitNumber),

      Conversation.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalConversations / limitNumber);

    return res.status(200).json({
      success: true,
      pagination: {
        currentPage: pageNumber,
        limit: limitNumber,
        totalConversations,
        totalPages,
        hasNextPage: pageNumber < totalPages,
        hasPreviousPage: pageNumber > 1 && totalPages > 0,
      },
      count: conversations.length,
      conversations,
    });
  } catch (error) {
    next(error);
  }
};

// Search conversations by title or message content
const searchConversations = async (req, res, next) => {
  try {
    const { q } = req.query;

    if (typeof q !== "string" || !q.trim()) {
      return res.status(400).json({
        success: false,
        message: "A search query is required",
      });
    }

    const searchTerm = q.trim();

    const escapedSearchTerm = searchTerm.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const searchRegex = new RegExp(escapedSearchTerm, "i");

    const titleMatches = await Conversation.find({
      user: req.user._id,
      title: searchRegex,
    }).select("_id");

    const matchingMessages = await Message.find({
      content: searchRegex,
    }).select("conversation");

    const conversationIds = new Set([
      ...titleMatches.map((item) => item._id.toString()),
      ...matchingMessages.map((item) => item.conversation.toString()),
    ]);

    if (conversationIds.size === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        conversations: [],
      });
    }

    const conversations = await Conversation.find({
      _id: { $in: Array.from(conversationIds) },
      user: req.user._id,
    }).sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: conversations.length,
      conversations,
    });
  } catch (error) {
    next(error);
  }
};

// Archive or unarchive a conversation
const toggleConversationArchive = async (req, res, next) => {
  try {
    const { isArchived } = req.body;

    if (typeof isArchived !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isArchived must be true or false",
      });
    }

    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
      },
      {
        isArchived,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: isArchived
        ? "Conversation archived successfully"
        : "Conversation unarchived successfully",
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

// Get a single conversation
const getConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

// Update conversation title
const updateConversation = async (req, res, next) => {
  try {
    const { title } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid conversation title is required",
      });
    }

    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
      },
      { title: title.trim() },
      { new: true, runValidators: true }
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Conversation updated successfully",
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

// Delete a conversation and its related messages and feedback
const deleteConversation = async (req, res, next) => {
  try {
    // First verify ownership
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    // Find all messages belonging to this conversation
    const messages = await Message.find({
      conversation: conversation._id,
    }).select("_id");

    const messageIds = messages.map((message) => message._id);

    // Delete feedback associated with these messages
    if (messageIds.length > 0) {
      await Feedback.deleteMany({
        message: { $in: messageIds },
      });
    }

    // Delete all messages belonging to this conversation
    await Message.deleteMany({
      conversation: conversation._id,
    });

    // Finally delete the conversation
    await Conversation.deleteOne({
      _id: conversation._id,
      user: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: "Conversation and all related messages and feedback deleted successfully",
      deleted: {
        conversationId: conversation._id,
        messages: messageIds.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createConversation,
  getConversations,
  searchConversations,
  toggleConversationArchive,
  getConversation,
  updateConversation,
  deleteConversation,
};