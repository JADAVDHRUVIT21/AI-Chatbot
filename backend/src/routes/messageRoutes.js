  const express = require("express");

const {
  getMessages,
  createMessage,
  editMessage,
  deleteMessage,
} = require("../controllers/messageController");

const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

router.use(protect);

router.route("/:conversationId")
  .get(getMessages)
  .post(upload.array("attachments", 5), createMessage);

router.put("/:conversationId/:messageId", editMessage);

router.delete("/:conversationId/:messageId", deleteMessage);

module.exports = router;