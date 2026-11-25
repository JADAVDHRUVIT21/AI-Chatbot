const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const env = require("./env");
const User = require("../models/User");
const Conversation = require("../models/Conversation");

let io;

// Authenticate every Socket.io connection using JWT
const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);

      const user = await User.findById(decoded.id);

      if (!user || !user.isActive) {
        return next(new Error("Invalid or inactive user"));
      }

      socket.user = user;

      next();
    } catch (error) {
      next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(
      `Authenticated socket connected: ${socket.id} | User: ${socket.user._id}`
    );

    // Join only conversations owned by the authenticated user
    socket.on("join_conversation", async (conversationId, callback) => {
      try {
        if (
          typeof conversationId !== "string" ||
          !/^[0-9a-fA-F]{24}$/.test(conversationId)
        ) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: "Invalid conversation ID",
            });
          }
          return;
        }

        const conversation = await Conversation.exists({
          _id: conversationId,
          user: socket.user._id,
        });

        if (!conversation) {
          if (typeof callback === "function") {
            callback({
              success: false,
              message: "Conversation not found or access denied",
            });
          }
          return;
        }

        socket.join(`conversation:${conversationId}`);

        if (typeof callback === "function") {
          callback({
            success: true,
            message: "Joined conversation successfully",
          });
        }

        console.log(
          `Socket ${socket.id} joined conversation ${conversationId}`
        );
      } catch (error) {
        console.error("Join conversation error:", error.message);

        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Failed to join conversation",
          });
        }
      }
    });

    // Leave a conversation room
    socket.on("leave_conversation", (conversationId) => {
      if (
        typeof conversationId !== "string" ||
        !/^[0-9a-fA-F]{24}$/.test(conversationId)
      ) {
        return;
      }

      socket.leave(`conversation:${conversationId}`);

      console.log(
        `Socket ${socket.id} left conversation ${conversationId}`
      );
    });

    socket.on("disconnect", (reason) => {
      console.log(`Socket disconnected: ${socket.id} (${reason})`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.io has not been initialized");
  }

  return io;
};

module.exports = {
  initializeSocket,
  getIO,
};