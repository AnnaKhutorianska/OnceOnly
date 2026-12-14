import { api, isApiError } from "@/lib/api";

export type User = {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
};

export type RegisterInput = {
  email: string;
  password: string;
  displayName: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export const register = (input: RegisterInput) =>
  api.post<User>("/auth/register", input);

// A wrong password is also a 401, which must not be treated as an expired session.
export const login = (input: LoginInput) =>
  api.post<User>("/auth/login", input, { skipUnauthorizedHandler: true });

export const logout = () => api.post<void>("/auth/logout");

export const getMe = async (): Promise<User | null> => {
  try {
    return await api.get<User>("/auth/me", { skipUnauthorizedHandler: true });
  } catch (error) {
    if (isApiError(error) && error.status === 401) return null;
    throw error;
  }
};
