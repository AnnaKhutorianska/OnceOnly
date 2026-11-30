import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export interface JwtPayload {
  /** Subject — the user id. */
  sub: string;
  iat?: number;
  exp?: number;
}

/** Injects the verified JWT payload set by `JwtAuthGuard`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload | undefined =>
    ctx.switchToHttp().getRequest<{ user?: JwtPayload }>().user,
);
