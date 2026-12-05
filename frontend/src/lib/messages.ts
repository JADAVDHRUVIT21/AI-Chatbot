import api from "./api";

export interface ChatMessage {
  _id: string;
  conversation: string;
  sender: "user" | "assistant";
  content: string;
  status: string;
  model?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MessagesResponse {
  success: boolean;
  count: number;
  messages: ChatMessage[];
  pagination: {
    currentPage: number;
    limit: number;
    totalMessages: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface SendMessageResponse {
  success: boolean;
  message: string;
  data: {
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
  };
}

// Get messages belonging to a conversation.
export const getMessages = async (
  conversationId: string,
  page = 1,
  limit = 100
): Promise<MessagesResponse> => {
  const response = await api.get(`/messages/${conversationId}`, {
    params: { page, limit },
  });

  return response.data;
};

// Send a message and receive the Gemini AI response.
export const sendMessage = async (
  conversationId: string,
  content: string
): Promise<SendMessageResponse> => {
  const response = await api.post(`/messages/${conversationId}`, {
    content,
  });

  return response.data;
};

// Edit a user message and regenerate the AI response.
export const editMessage = async (
  conversationId: string,
  messageId: string,
  content: string
) => {
  const response = await api.put(
    `/messages/${conversationId}/${messageId}`,
    { content }
  );

  return response.data;
};

// Delete a message and its associated AI response.
export const deleteMessage = async (
  conversationId: string,
  messageId: string
) => {
  const response = await api.delete(
    `/messages/${conversationId}/${messageId}`
  );

  return response.data;
};