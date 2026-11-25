const express = require("express");

const {
  getMessages,
  createMessage,
  editMessage,
  deleteMessage,
} = require("../controllers/messageController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.route("/:conversationId")
  .get(getMessages)
  .post(createMessage);

router.put("/:conversationId/:messageId", editMessage);

router.delete("/:conversationId/:messageId", deleteMessage);

module.exports = router;