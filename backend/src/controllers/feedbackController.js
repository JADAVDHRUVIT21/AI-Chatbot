const Feedback = require("../models/Feedback");
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const { getIO } = require("../config/socket");

// Submit or update feedback for an AI response
const submitFeedback = async (req, res, next) => {
  try {
    const { rating, comment = "" } = req.body;
    const { messageId } = req.params;

    if (!["positive", "negative"].includes(rating)) {
      return res.status(400).json({
        success: false,
        message: "Rating must be positive or negative",
      });
    }

    if (typeof comment !== "string") {
      return res.status(400).json({
        success: false,
        message: "Comment must be a string",
      });
    }

    const message = await Message.findById(messageId);

    if (!message || message.sender !== "assistant") {
      return res.status(404).json({
        success: false,
        message: "AI message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const feedback = await Feedback.findOneAndUpdate(
      {
        user: req.user._id,
        message: message._id,
      },
      {
        user: req.user._id,
        conversation: conversation._id,
        message: message._id,
        rating,
        comment: comment.trim(),
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    // Keep the rating on the message itself as well
    message.feedback = rating;
    await message.save();

    // Notify connected clients in this conversation
    try {
      getIO()
        .to(`conversation:${conversation._id}`)
        .emit("feedback:updated", {
          feedback,
          messageId: message._id.toString(),
          conversationId: conversation._id.toString(),
        });
    } catch (socketError) {
      console.error(
        "Socket.io feedback event emission failed:",
        socketError.message
      );
    }

    return res.status(200).json({
      success: true,
      message: "Feedback submitted successfully",
      feedback,
    });
  } catch (error) {
    next(error);
  }
};

// Get feedback for a specific AI message
const getMessageFeedback = async (req, res, next) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId);

    if (!message || message.sender !== "assistant") {
      return res.status(404).json({
        success: false,
        message: "AI message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const feedback = await Feedback.findOne({
      user: req.user._id,
      message: message._id,
    });

    return res.status(200).json({
      success: true,
      feedback,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitFeedback,
  getMessageFeedback,
};