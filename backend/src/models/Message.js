const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },

    sender: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },

    content: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["sent", "delivered", "failed"],
      default: "sent",
    },

    model: {
      type: String,
      default: null,
    },

    feedback: {
      type: String,
      enum: ["positive", "negative", null],
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.index({
  conversation: 1,
  createdAt: 1,
});

const Message = mongoose.model("Message", messageSchema);

module.exports = Message;