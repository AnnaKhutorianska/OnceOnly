import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';

import { AuthModule } from './auth/auth.module.js';
import { validateEnv } from './config/env.js';
import { DatabaseModule } from './db/database.module.js';
import { HealthController } from './health/health.controller.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { SecretsModule } from './secrets/secrets.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    RateLimitModule,
    AuthModule,
    SecretsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
