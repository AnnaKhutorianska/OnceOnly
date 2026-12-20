import {
  Body,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { CurrentUser } from '../auth/current-user.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { UserResponse } from '../users/user.response.js';
import {
  createSecretSchema,
  type CreateSecretBody,
} from './secrets.schemas.js';
import { SecretsService } from './secrets.service.js';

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
}
