const express = require("express");
const cors = require("cors");

const env = require("./config/env");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

const app = express();

// CORS configuration
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Health check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "AI Chatbot API is running..!",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// Root API
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to AI Chatbot API",
    version: "1.0.0",
  });
});

// 404 and centralized error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;