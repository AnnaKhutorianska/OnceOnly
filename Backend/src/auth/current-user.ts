import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { UserResponse } from '../users/user.response.js';

export type AuthenticatedRequest = { user?: UserResponse };

/** Injects the user loaded by `JwtAuthGuard`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UserResponse | undefined =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
