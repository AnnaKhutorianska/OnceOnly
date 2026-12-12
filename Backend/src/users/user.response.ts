import type { User } from '../db/schema.js';

export type UserResponse = {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
};

export const toUserResponse = (user: User): UserResponse => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  createdAt: user.createdAt.toISOString(),
});

export type UserSummary = Pick<UserResponse, 'id' | 'email' | 'displayName'>;

export const toUserSummary = (user: User): UserSummary => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
});
