import {
  Controller,
  Get,
  NotFoundException,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { emailSchema } from '../auth/auth.schemas.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { toUserSummary, type UserSummary } from './user.response.js';
import { UsersRepository } from './users.repository.js';

export const LOOKUP_LIMIT = 10;

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersRepository) {}

  // Exact match only, and strictly throttled, so the endpoint can't be used to list or guess accounts.
  @Get('lookup')
  @Throttle({ default: { limit: LOOKUP_LIMIT, ttl: 60_000 } })
  async lookup(
    @Query('email', { schema: emailSchema }) email: string,
  ): Promise<UserSummary> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new NotFoundException('No user with this email');
    }
    return toUserSummary(user);
  }
}
