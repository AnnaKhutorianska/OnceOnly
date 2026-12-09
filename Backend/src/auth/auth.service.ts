import { ConflictException, Injectable } from '@nestjs/common';

import { isUniqueViolation } from '../db/errors.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { UsersRepository } from '../users/users.repository.js';
import type { RegisterBody } from './auth.schemas.js';
import { PasswordService } from './password.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordService,
  ) {}

  async register({
    email,
    password,
    displayName,
  }: RegisterBody): Promise<UserResponse> {
    const { hash, salt } = await this.passwords.hash(password);
    try {
      const user = await this.users.create({
        email,
        displayName,
        passwordHash: hash,
        passwordSalt: salt,
      });
      return toUserResponse(user);
    } catch (error) {
      if (isUniqueViolation(error, 'users_email_unique')) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }
}
