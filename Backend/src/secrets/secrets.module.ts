import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';

import type { Env } from '../config/env.js';
import { CryptoModule } from '../crypto/crypto.module.js';
import { UsersModule } from '../users/users.module.js';
import { noStore } from './no-store.middleware.js';
import { SecretsCleanupService } from './secrets-cleanup.service.js';
import { SecretsController } from './secrets.controller.js';
import { SecretsRepository } from './secrets.repository.js';
import { TEXT_MAX_BYTES } from './secrets.schemas.js';
import { SecretsService } from './secrets.service.js';

const BYTES_PER_MB = 1024 * 1024;

@Module({
  imports: [
    CryptoModule,
    UsersModule,
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        // Non-ASCII file names arrive mangled with multer's default latin1.
        defParamCharset: 'utf8',
        limits: {
          fileSize:
            config.get('MAX_FILE_SIZE_MB', { infer: true }) * BYTES_PER_MB,
          files: 1,
          fieldSize: TEXT_MAX_BYTES * 2,
          fields: config.get('MAX_RECIPIENTS', { infer: true }) + 10,
        },
      }),
    }),
  ],
  controllers: [SecretsController],
  providers: [SecretsService, SecretsRepository, SecretsCleanupService],
})
export class SecretsModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(noStore).forRoutes(SecretsController);
  }
}
