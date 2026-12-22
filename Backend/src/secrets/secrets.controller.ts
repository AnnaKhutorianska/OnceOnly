import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';

import { CurrentUser } from '../auth/current-user.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { UserResponse } from '../users/user.response.js';
import {
  createSecretSchema,
  revealSecretSchema,
  type CreateSecretBody,
  type RevealSecretBody,
} from './secrets.schemas.js';
import { SecretsService } from './secrets.service.js';

export const CREATE_LIMIT_PER_MINUTE = 10;
export const REVEAL_LIMIT_PER_MINUTE = 20;
const MINUTE_MS = 60_000;

// Malformed ids get the same 404 as unknown ones.
const secretIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException('Secret not found'),
});

@Controller('secrets')
@UseGuards(JwtAuthGuard)
export class SecretsController {
  constructor(private readonly secrets: SecretsService) {}

  @Post()
  @Throttle({ default: { limit: CREATE_LIMIT_PER_MINUTE, ttl: MINUTE_MS } })
  @UseInterceptors(FileInterceptor('file'))
  create(
    @CurrentUser() user: UserResponse,
    @Body({ schema: createSecretSchema }) body: CreateSecretBody,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.secrets.create(user.id, body, file);
  }

  @Get('inbox')
  inbox(@CurrentUser() user: UserResponse) {
    return this.secrets.inbox(user.id);
  }

  @Get('sent')
  sent(@CurrentUser() user: UserResponse) {
    return this.secrets.sent(user.id);
  }

  @Get(':id')
  metadata(
    @CurrentUser() user: UserResponse,
    @Param('id', secretIdPipe) id: string,
  ) {
    return this.secrets.metadata(user.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  revoke(
    @CurrentUser() user: UserResponse,
    @Param('id', secretIdPipe) id: string,
  ) {
    return this.secrets.revoke(user.id, id);
  }

  // Wrong passphrases are capped per recipient by max_attempts; this caps guessing across many secrets.
  @Post(':id/reveal')
  @HttpCode(200)
  @Throttle({ default: { limit: REVEAL_LIMIT_PER_MINUTE, ttl: MINUTE_MS } })
  async reveal(
    @CurrentUser() user: UserResponse,
    @Param('id', secretIdPipe) id: string,
    @Body({ schema: revealSecretSchema }) { passphrase }: RevealSecretBody,
    @Res({ passthrough: true }) res: Response,
  ) {
    const revealed = await this.secrets.reveal(user.id, id, passphrase);
    if (revealed.kind === 'text') {
      return { text: revealed.text };
    }
    // Always a download, never rendered: the stored MIME type came from the uploader and can't be trusted.
    res.attachment(revealed.fileName);
    res.setHeader('Content-Type', revealed.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(revealed.content, {
      length: revealed.content.length,
    });
  }
}
