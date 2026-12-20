import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PasswordService } from '../auth/password.service.js';
import type { Env } from '../config/env.js';
import { CryptoService } from '../crypto/crypto.service.js';
import type { NewSecret } from '../db/schema.js';
import { UsersRepository } from '../users/users.repository.js';
import { SecretsRepository } from './secrets.repository.js';
import type { CreateSecretBody } from './secrets.schemas.js';
import { ALLOWED_MIME_TYPES, sanitizeFileName } from './uploaded-file.js';

export type UploadedSecretFile = Pick<
  Express.Multer.File,
  'buffer' | 'originalname' | 'mimetype' | 'size'
>;

type SecretContent = Pick<NewSecret, 'kind' | 'fileName' | 'mimeType'> & {
  plaintext: Buffer;
};

export type CreatedSecret = {
  id: string;
  expiresAt: string;
};

@Injectable()
export class SecretsService {
  constructor(
    private readonly secrets: SecretsRepository,
    private readonly users: UsersRepository,
    private readonly crypto: CryptoService,
    private readonly passwords: PasswordService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async create(
    ownerId: string,
    {
      text,
      recipientIds,
      ttlMinutes,
      passphrase,
      maxAttempts,
    }: CreateSecretBody,
    file?: UploadedSecretFile,
  ): Promise<CreatedSecret> {
    const { plaintext, ...content } = this.contentFrom(text, file);
    const recipients = await this.validRecipients(ownerId, recipientIds);
    const id = randomUUID();
    // The id as associated data ties the ciphertext to this row, so it can't be moved to another secret.
    const encrypted = this.crypto.encrypt(plaintext, Buffer.from(id));
    const ttl =
      ttlMinutes ?? this.config.get('DEFAULT_TTL_MINUTES', { infer: true });
    const expiresAt = new Date(Date.now() + ttl * 60_000);
    const protection = passphrase
      ? await this.passphraseProtection(passphrase, maxAttempts)
      : {};

    await this.secrets.createWithRecipients(
      {
        id,
        ownerId,
        ...content,
        ...encrypted,
        ...protection,
        sizeBytes: plaintext.length,
        expiresAt,
      },
      recipients,
    );
    return { id, expiresAt: expiresAt.toISOString() };
  }

  private async passphraseProtection(
    passphrase: string,
    maxAttempts: number | undefined,
  ): Promise<
    Pick<NewSecret, 'passphraseHash' | 'passphraseSalt' | 'maxAttempts'>
  > {
    const { hash, salt } = await this.passwords.hash(passphrase);
    return { passphraseHash: hash, passphraseSalt: salt, maxAttempts };
  }

  private contentFrom(
    text: string | undefined,
    file: UploadedSecretFile | undefined,
  ): SecretContent {
    if (text !== undefined && file) {
      throw new BadRequestException('Send either text or a file, not both');
    }
    if (file) {
      if (file.size === 0) {
        throw new BadRequestException('The file is empty');
      }
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        throw new UnsupportedMediaTypeException(
          "This file type can't be shared",
        );
      }
      return {
        kind: 'file',
        fileName: sanitizeFileName(file.originalname),
        mimeType: file.mimetype,
        plaintext: file.buffer,
      };
    }
    if (text === undefined) {
      throw new BadRequestException('Add the secret text or a file');
    }
    return { kind: 'text', plaintext: Buffer.from(text, 'utf8') };
  }

  private async validRecipients(ownerId: string, recipientIds: string[]) {
    const ids = [...new Set(recipientIds)];
    const max = this.config.get('MAX_RECIPIENTS', { infer: true });
    if (ids.length > max) {
      throw new BadRequestException(`You can add at most ${max} recipients`);
    }
    if (ids.includes(ownerId)) {
      throw new BadRequestException("You can't send a secret to yourself");
    }
    const existing = new Set(await this.users.findExistingIds(ids));
    if (ids.some((id) => !existing.has(id))) {
      throw new BadRequestException('One of the recipients no longer exists');
    }
    return ids;
  }
}
