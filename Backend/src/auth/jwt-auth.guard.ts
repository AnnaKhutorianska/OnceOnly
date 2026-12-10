import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

import { toUserResponse } from '../users/user.response.js';
import { UsersRepository } from '../users/users.repository.js';
import { AUTH_COOKIE } from './auth-cookie.js';
import type { AuthenticatedRequest } from './current-user.js';
import type { JwtPayload } from './jwt-payload.js';

const tokenFrom = (request: Request): string | undefined => {
  const cookie: unknown = request.cookies?.[AUTH_COOKIE];
  if (typeof cookie === 'string' && cookie) {
    return cookie;
  }
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  return scheme === 'Bearer' && token ? token : undefined;
};

/**
 * Accepts the auth cookie, or `Authorization: Bearer <jwt>` for curl and tests,
 * and attaches the user to `request.user`.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & AuthenticatedRequest>();
    const token = tokenFrom(request);
    if (!token) {
      throw new UnauthorizedException();
    }
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException();
    }
    // Looked up on every request so a deleted account loses access at once, not when its token expires.
    const user = await this.users.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }
    request.user = toUserResponse(user);
    return true;
  }
}
