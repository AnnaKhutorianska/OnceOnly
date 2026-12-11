import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

export const DEFAULT_LIMIT = 100;
export const DEFAULT_TTL_MS = 60_000;

/**
 * Limits every route to DEFAULT_LIMIT requests per DEFAULT_TTL_MS per client IP.
 * Tighten a route with `@Throttle({ default: { limit, ttl } })`.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', limit: DEFAULT_LIMIT, ttl: DEFAULT_TTL_MS },
      ],
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class RateLimitModule {}
