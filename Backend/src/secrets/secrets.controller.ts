import {
  Body,
  Controller,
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

// Malformed ids get the same 404 as unknown ones.
const secretIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException('Secret not found'),
});

@Controller('secrets')
@UseGuards(JwtAuthGuard)
export class SecretsController {
  constructor(private readonly secrets: SecretsService) {}

  @Post()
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

  @Post(':id/reveal')
  @HttpCode(200)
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
