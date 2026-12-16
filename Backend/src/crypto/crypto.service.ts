import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

export type EncryptedPayload = {
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
};

/**
 * AES-256-GCM with MASTER_ENCRYPTION_KEY. Pass the same `associatedData` (e.g. the secret id)
 * to encrypt and decrypt to bind a ciphertext to its row.
 */
@Injectable()
export class CryptoService {
  private readonly key: Buffer;

  constructor(config: ConfigService<Env, true>) {
    this.key = config.get('MASTER_ENCRYPTION_KEY', { infer: true });
  }

  encrypt(plaintext: Buffer, associatedData?: Buffer): EncryptedPayload {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });
    if (associatedData) cipher.setAAD(associatedData);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext),
      cipher.final(),
    ]);
    return { ciphertext, iv, authTag: cipher.getAuthTag() };
  }

  /** Throws if the ciphertext, IV, tag or associated data was changed. */
  decrypt(
    { ciphertext, iv, authTag }: EncryptedPayload,
    associatedData?: Buffer,
  ): Buffer {
    // Without a fixed authTagLength, Node accepts tags as short as 4 bytes, which are far easier to forge.
    const decipher = createDecipheriv(ALGORITHM, this.key, iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });
    decipher.setAuthTag(authTag);
    if (associatedData) decipher.setAAD(associatedData);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }
}
