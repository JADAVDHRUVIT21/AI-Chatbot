const express = require("express");

const {
  register,
  login,
  googleLogin,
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
  googleLoginValidation,
} = require("../validators/authValidation");

const router = express.Router();

// Registration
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

// Google login
router.post(
  "/google",
  authLimiter,
  googleLoginValidation,
  validateRequest,
  googleLogin
);

// Protected user profile
router.get("/me", protect, getMe);

module.exports = router;