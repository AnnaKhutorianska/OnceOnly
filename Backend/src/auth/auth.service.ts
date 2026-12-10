import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { isUniqueViolation } from '../db/errors.js';
import { toUserResponse, type UserResponse } from '../users/user.response.js';
import { UsersRepository } from '../users/users.repository.js';
import type { LoginBody, RegisterBody } from './auth.schemas.js';
import type { JwtPayload } from './jwt-payload.js';
import { PasswordService } from './password.service.js';

export type LoginResult = {
  user: UserResponse;
  token: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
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

  async login({ email, password }: LoginBody): Promise<LoginResult> {
    const user = await this.users.findByEmail(email);
    const valid = await this.passwords.verify(
      password,
      user && { hash: user.passwordHash, salt: user.passwordSalt },
    );
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const payload: JwtPayload = { sub: user.id };
    return {
      user: toUserResponse(user),
      token: await this.jwt.signAsync(payload),
    };
  }
}
