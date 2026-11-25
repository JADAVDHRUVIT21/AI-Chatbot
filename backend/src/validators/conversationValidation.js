const { body, param, query } = require("express-validator");

// Create conversation
const createConversationValidation = [
  body("title")
    .optional()
    .isString()
    .withMessage("Title must be a string")
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Title must be between 1 and 100 characters"),
];

// Get conversations with pagination and filtering
const getConversationsValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),

  query("isArchived")
    .optional()
    .isIn(["true", "false"])
    .withMessage("isArchived must be true or false"),
];

// Search conversations
const searchConversationsValidation = [
  query("q")
    .trim()
    .notEmpty()
    .withMessage("A search query is required")
    .isLength({ max: 200 })
    .withMessage("Search query cannot exceed 200 characters"),
];

// Archive or unarchive conversation
const archiveConversationValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid conversation ID"),

  body("isArchived")
    .isBoolean({ strict: true })
    .withMessage("isArchived must be a Boolean value"),
];

// Get a conversation
const getConversationValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid conversation ID"),
];

// Update conversation title
const updateConversationValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid conversation ID"),

  body("title")
    .isString()
    .withMessage("Title must be a string")
    .trim()
    .notEmpty()
    .withMessage("A conversation title is required")
    .isLength({ max: 100 })
    .withMessage("Title cannot exceed 100 characters"),
];

// Delete conversation
const deleteConversationValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid conversation ID"),
];

module.exports = {
  createConversationValidation,
  getConversationsValidation,
  searchConversationsValidation,
  archiveConversationValidation,
  getConversationValidation,
  updateConversationValidation,
  deleteConversationValidation,
};