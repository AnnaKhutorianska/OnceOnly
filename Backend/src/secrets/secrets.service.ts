import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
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

export type InboxItem = {
  id: string;
  kind: 'text' | 'file';
  fileName: string | null;
  sizeBytes: number;
  sentAt: string;
  expiresAt: string;
  requiresPassphrase: boolean;
  sender: { id: string; email: string; displayName: string };
};

export type RecipientStatus = 'pending' | 'read' | 'expired';

export type SentItem = Omit<InboxItem, 'sender'> & {
  recipients: Array<{
    id: string;
    email: string;
    displayName: string;
    status: RecipientStatus;
    readAt: string | null;
  }>;
};

const GONE_MESSAGE = 'This secret was already opened or has expired';

type InboxRow = Awaited<ReturnType<SecretsRepository['findInbox']>>[number];

const toInboxItem = (row: InboxRow): InboxItem => ({
  id: row.id,
  kind: row.kind,
  fileName: row.fileName,
  sizeBytes: row.sizeBytes,
  sentAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
  requiresPassphrase: row.hasPassphrase,
  sender: row.sender,
});

const recipientStatus = (
  readAt: Date | null,
  secret: { expiresAt: Date; purgedAt: Date | null },
  now: Date,
): RecipientStatus => {
  if (readAt) return 'read';
  return secret.purgedAt || secret.expiresAt <= now ? 'expired' : 'pending';
};

export type RevealedSecret =
  | { kind: 'text'; text: string }
  | { kind: 'file'; fileName: string; mimeType: string; content: Buffer };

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

  async inbox(userId: string): Promise<InboxItem[]> {
    const rows = await this.secrets.findInbox(userId);
    return rows.map(toInboxItem);
  }

  /** The same 404 for every reason, so nobody learns whether a secret exists. */
  async metadata(userId: string, secretId: string): Promise<InboxItem> {
    const [row] = await this.secrets.findInbox(userId, secretId);
    if (!row) {
      throw new NotFoundException('Secret not found');
    }
    return toInboxItem(row);
  }

  async sent(ownerId: string): Promise<SentItem[]> {
    const sent = await this.secrets.findSentBy(ownerId);
    const recipients = await this.secrets.findRecipientsOf(
      sent.map((secret) => secret.id),
    );
    const now = new Date();
    return sent.map((secret) => ({
      id: secret.id,
      kind: secret.kind,
      fileName: secret.fileName,
      sizeBytes: secret.sizeBytes,
      sentAt: secret.createdAt.toISOString(),
      expiresAt: secret.expiresAt.toISOString(),
      requiresPassphrase: secret.hasPassphrase,
      recipients: recipients
        .filter((recipient) => recipient.secretId === secret.id)
        .map(({ readAt, user }) => ({
          ...user,
          status: recipientStatus(readAt, secret, now),
          readAt: readAt?.toISOString() ?? null,
        })),
    }));
  }

  async revoke(ownerId: string, secretId: string): Promise<void> {
    if (!(await this.secrets.revoke(secretId, ownerId))) {
      throw new NotFoundException('Secret not found');
    }
  }

  async reveal(
    userId: string,
    secretId: string,
    passphrase?: string,
  ): Promise<RevealedSecret> {
    const outcome = await this.secrets.revealTransaction(async (tx) => {
      const locked = await tx.lock(secretId, userId);
      if (!locked) {
        throw new NotFoundException('Secret not found');
      }
      const { secret, recipient } = locked;
      if (
        recipient.readAt ||
        !secret.ciphertext ||
        secret.expiresAt.getTime() <= Date.now()
      ) {
        throw new GoneException(GONE_MESSAGE);
      }
      if (secret.passphraseHash && secret.passphraseSalt) {
        if (passphrase === undefined) {
          throw new ForbiddenException({
            message: 'This secret needs a passphrase',
            attemptsLeft: secret.maxAttempts - recipient.failedAttempts,
          });
        }
        const correct = await this.passwords.verify(passphrase, {
          hash: secret.passphraseHash,
          salt: secret.passphraseSalt,
        });
        if (!correct) {
          const failedAttempts = recipient.failedAttempts + 1;
          const lockedOut = failedAttempts >= secret.maxAttempts;
          await tx.recordFailedAttempt(
            secretId,
            userId,
            failedAttempts,
            lockedOut,
          );
          if (lockedOut) await tx.purgeIfAllRead(secretId);
          // Returned, not thrown: throwing would roll back the count and allow unlimited guesses.
          return {
            status: 'wrong-passphrase',
            attemptsLeft: secret.maxAttempts - failedAttempts,
          } as const;
        }
      }
      if (!(await tx.markRead(secretId, userId))) {
        throw new GoneException(GONE_MESSAGE);
      }
      // Decrypting inside the transaction rolls back read_at if it fails, so a server fault doesn't burn the only view.
      const plaintext = this.crypto.decrypt(
        {
          ciphertext: secret.ciphertext,
          iv: secret.iv,
          authTag: secret.authTag,
        },
        Buffer.from(secret.id),
      );
      await tx.purgeIfAllRead(secretId);
      const revealed: RevealedSecret =
        secret.kind === 'file'
          ? {
              kind: 'file',
              fileName: secret.fileName!,
              mimeType: secret.mimeType!,
              content: plaintext,
            }
          : { kind: 'text', text: plaintext.toString('utf8') };
      return { status: 'revealed', revealed } as const;
    });

    if (outcome.status === 'wrong-passphrase') {
      throw new ForbiddenException({
        message:
          outcome.attemptsLeft > 0
            ? 'Wrong passphrase'
            : 'Too many wrong passphrases. This secret is no longer available to you.',
        attemptsLeft: outcome.attemptsLeft,
      });
    }
    return outcome.revealed;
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
