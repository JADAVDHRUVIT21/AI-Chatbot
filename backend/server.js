const http = require("http");

const app = require("./src/app");
const connectDB = require("./src/config/db");
const env = require("./src/config/env");
const { initializeSocket } = require("./src/config/socket");

const startServer = async () => {
  try {
    await connectDB();

    // Create HTTP server
    const httpServer = http.createServer(app);

    // Initialize Socket.io
    initializeSocket(httpServer);

    // Start server
    httpServer.listen(env.PORT, () => {
      console.log("-----------------------------------");
      console.log("AI Chatbot Backend Started..!");
      console.log(`Server: http://localhost:${env.PORT}`);
      console.log(`Socket.io: Enabled`);
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log("-----------------------------------");
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();