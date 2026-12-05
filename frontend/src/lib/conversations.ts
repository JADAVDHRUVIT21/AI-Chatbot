import api from "./api";

export interface Conversation {
  _id: string;
  title: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastMessageAt?: string;
}

export interface ConversationResponse {
  success: boolean;
  message?: string;
  conversation: Conversation;
}

export interface ConversationsResponse {
  success: boolean;
  count: number;
  conversations: Conversation[];
  pagination?: {
    currentPage: number;
    limit: number;
    totalConversations: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

// Create a new conversation.
export const createConversation = async (
  title = "New Chat"
): Promise<ConversationResponse> => {
  const response = await api.post("/conversations", { title });
  return response.data;
};

// Get conversation history.
export const getConversations = async (
  page = 1,
  limit = 20,
  isArchived = false
): Promise<ConversationsResponse> => {
  const response = await api.get("/conversations", {
    params: { page, limit, isArchived },
  });

  return response.data;
};

// Search conversations.
export const searchConversations = async (
  query: string
): Promise<ConversationsResponse> => {
  const response = await api.get("/conversations/search", {
    params: { q: query },
  });

  return response.data;
};

// Get a single conversation.
export const getConversation = async (
  conversationId: string
): Promise<ConversationResponse> => {
  const response = await api.get(`/conversations/${conversationId}`);
  return response.data;
};

// Rename a conversation.
export const renameConversation = async (
  conversationId: string,
  title: string
): Promise<ConversationResponse> => {
  const response = await api.put(`/conversations/${conversationId}`, {
    title,
  });

  return response.data;
};

// Archive or unarchive a conversation.
export const archiveConversation = async (
  conversationId: string,
  isArchived: boolean
): Promise<ConversationResponse> => {
  const response = await api.patch(
    `/conversations/${conversationId}/archive`,
    { isArchived }
  );

  return response.data;
};

// Delete a conversation.
export const deleteConversation = async (
  conversationId: string
): Promise<{ success: boolean; message: string }> => {
  const response = await api.delete(`/conversations/${conversationId}`);
  return response.data;
};