const express = require("express");

const {
  createConversation,
  getConversations,
  searchConversations,
  toggleConversationArchive,
  getConversation,
  updateConversation,
  deleteConversation,
} = require("../controllers/conversationController");

const { protect } = require("../middleware/authMiddleware");

const {
  validateRequest,
} = require("../middleware/validationMiddleware");

const {
  createConversationValidation,
  getConversationsValidation,
  searchConversationsValidation,
  archiveConversationValidation,
  getConversationValidation,
  updateConversationValidation,
  deleteConversationValidation,
} = require("../validators/conversationValidation");

const router = express.Router();

router.use(protect);

// Create and get all conversations
router.route("/")
  .post(
    createConversationValidation,
    validateRequest,
    createConversation
  )
  .get(
    getConversationsValidation,
    validateRequest,
    getConversations
  );

// Search conversations
router.get(
  "/search",
  searchConversationsValidation,
  validateRequest,
  searchConversations
);

// Archive or unarchive a conversation
router.patch(
  "/:id/archive",
  archiveConversationValidation,
  validateRequest,
  toggleConversationArchive
);

// Get, update, or delete a specific conversation
router.route("/:id")
  .get(
    getConversationValidation,
    validateRequest,
    getConversation
  )
  .put(
    updateConversationValidation,
    validateRequest,
    updateConversation
  )
  .delete(
    deleteConversationValidation,
    validateRequest,
    deleteConversation
  );

module.exports = router;