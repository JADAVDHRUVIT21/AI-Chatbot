const express = require("express");

const {
  submitFeedback,
  getMessageFeedback,
} = require("../controllers/feedbackController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.route("/:messageId")
  .post(submitFeedback)
  .get(getMessageFeedback);

module.exports = router;