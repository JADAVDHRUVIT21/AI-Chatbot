
import api from "./api";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  authProviders?: string[];
  isEmailVerified?: boolean;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token: string;
  user: AuthUser;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export const registerUser = async (
  data: RegisterData
): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/register", data);
  return response.data;
};

export const loginUser = async (
  data: LoginData
): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>("/auth/login", data);
  return response.data;
};

export const getCurrentUser = async (): Promise<{
  success: boolean;
  user: AuthUser;
}> => {
  const response = await api.get("/auth/me");
  return response.data;
};

export const saveAuthSession = (data: AuthResponse): void => {
  if (typeof window === "undefined") return;

  localStorage.setItem("lumina_token", data.token);
  localStorage.setItem("lumina_user", JSON.stringify(data.user));
};

export const clearAuthSession = (): void => {
  if (typeof window === "undefined") return;

  localStorage.removeItem("lumina_token");
  localStorage.removeItem("lumina_user");
};