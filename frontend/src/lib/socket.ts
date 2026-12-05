import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export const connectSocket = (token: string): Socket => {
  if (socket?.connected) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socket = io(
    process.env.NEXT_PUBLIC_SOCKET_URL ||
      "https://ai-chatbot-140c.onrender.com",
    {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    }
  );

  return socket;
};

export const getSocket = (): Socket | null => socket;

export const disconnectSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const joinConversation = (
  conversationId: string
): Promise<{ success: boolean; message: string }> => {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(new Error("Socket is not connected."));
      return;
    }

    socket.emit(
      "join_conversation",
      conversationId,
      (response: { success: boolean; message: string }) => {
        if (response.success) {
          resolve(response);
        } else {
          reject(new Error(response.message));
        }
      }
    );
  });
};

export const leaveConversation = (conversationId: string): void => {
  socket?.emit("leave_conversation", conversationId);
};