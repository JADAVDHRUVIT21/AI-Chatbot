
const express = require("express");

const {
  register,
  login,
  getMe,
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const {
  authLimiter,
} = require("../middleware/rateLimitMiddleware");

const {
  validateRequest,
} = require("../middleware/validationMiddleware");

const {
  registerValidation,
  loginValidation,
} = require("../validators/authValidation");

const router = express.Router();

// Email registration
router.post(
  "/register",
  authLimiter,
  registerValidation,
  validateRequest,
  register
);

// Email and password login
router.post(
  "/login",
  authLimiter,
  loginValidation,
  validateRequest,
  login
);

// Protected user profile
router.get("/me", protect, getMe);

module.exports = router;
