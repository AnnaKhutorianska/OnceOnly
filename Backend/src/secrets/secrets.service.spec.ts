import { randomBytes, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import { PasswordService } from '../auth/password.service.js';
import type { Env } from '../config/env.js';
import { CryptoService } from '../crypto/crypto.service.js';
import type { NewSecret } from '../db/schema.js';
import type { UsersRepository } from '../users/users.repository.js';
import type { SecretsRepository } from './secrets.repository.js';
import { SecretsService, type UploadedSecretFile } from './secrets.service.js';

const settings: Partial<Env> = {
  MASTER_ENCRYPTION_KEY: randomBytes(32),
  MAX_RECIPIENTS: 3,
  DEFAULT_TTL_MINUTES: 60,
};
const config = {
  get: (key: keyof Env) => settings[key],
} as unknown as ConfigService<Env, true>;
const crypto = new CryptoService(config);
const passwords = new PasswordService({ logN: 10 });

const owner = randomUUID();
const bob = randomUUID();
const carol = randomUUID();

const setup = (existingUsers: string[] = [owner, bob, carol]) => {
  const createWithRecipients = vi.fn<
    (
      secret: NewSecret & { id: string },
      recipientIds: string[],
    ) => Promise<void>
  >(async () => {});
  const service = new SecretsService(
    { createWithRecipients } as unknown as SecretsRepository,
    {
      findExistingIds: async (ids: string[]) =>
        ids.filter((id) => existingUsers.includes(id)),
    } as unknown as UsersRepository,
    crypto,
    passwords,
    config,
  );
  const saved = () => {
    const [secret, recipientIds] = createWithRecipients.mock.calls[0]!;
    return { secret, recipientIds };
  };
  return { service, createWithRecipients, saved };
};

describe('SecretsService.create', () => {
  it('stores ciphertext that only decrypts with its own id', async () => {
    const { service, saved } = setup();

    const result = await service.create(owner, {
      text: 'the wifi password',
      recipientIds: [bob],
    });

    const { secret } = saved();
    expect(secret.id).toBe(result.id);
    expect(secret.ciphertext!.toString('utf8')).not.toContain('wifi');
    expect(
      crypto.decrypt(secret as never, Buffer.from(result.id)).toString(),
    ).toBe('the wifi password');
    expect(() =>
      crypto.decrypt(secret as never, Buffer.from(randomUUID())),
    ).toThrow();
    expect(secret).toMatchObject({
      ownerId: owner,
      kind: 'text',
      sizeBytes: 17,
    });
  });

  it('counts size in UTF-8 bytes', async () => {
    const { service, saved } = setup();

    await service.create(owner, { text: 'пароль', recipientIds: [bob] });

    expect(saved().secret.sizeBytes).toBe(12);
  });

  it('merges duplicate recipients', async () => {
    const { service, saved } = setup();

    await service.create(owner, {
      text: 'x',
      recipientIds: [bob, carol, bob],
    });

    expect(saved().recipientIds).toEqual([bob, carol]);
  });

  it('uses the given TTL, or the default', async () => {
    const { service } = setup();
    const before = Date.now();

    const custom = await service.create(owner, {
      text: 'x',
      recipientIds: [bob],
      ttlMinutes: 10,
    });
    const fallback = await service.create(owner, {
      text: 'x',
      recipientIds: [bob],
    });

    const minutesFromNow = (iso: string) =>
      Math.round((Date.parse(iso) - before) / 60_000);
    expect(minutesFromNow(custom.expiresAt)).toBe(10);
    expect(minutesFromNow(fallback.expiresAt)).toBe(60);
  });

  it.each([
    [
      'more recipients than allowed',
      [bob, carol, randomUUID(), randomUUID()],
      'at most 3',
    ],
    ['the sender as a recipient', [bob, owner], 'yourself'],
    ['an unknown recipient', [bob, randomUUID()], 'no longer exists'],
  ])('rejects %s without saving', async (_case, recipientIds, message) => {
    const { service, createWithRecipients } = setup();

    const error = await service
      .create(owner, { text: 'x', recipientIds })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as Error).message).toContain(message);
    expect(createWithRecipients).not.toHaveBeenCalled();
  });
});

describe('SecretsService.create with a file', () => {
  const file = (
    overrides: Partial<UploadedSecretFile> = {},
  ): UploadedSecretFile => {
    const buffer = overrides.buffer ?? randomBytes(256);
    return {
      buffer,
      size: buffer.length,
      originalname: 'id_rsa',
      mimetype: 'application/octet-stream',
      ...overrides,
    };
  };

  it('stores the file encrypted with its cleaned name and type', async () => {
    const { service, saved } = setup();
    const upload = file({ originalname: '../keys/пароль.env' });

    const result = await service.create(owner, { recipientIds: [bob] }, upload);

    const { secret } = saved();
    expect(secret).toMatchObject({
      kind: 'file',
      fileName: 'пароль.env',
      mimeType: 'application/octet-stream',
      sizeBytes: 256,
    });
    expect(
      crypto
        .decrypt(secret as never, Buffer.from(result.id))
        .equals(upload.buffer),
    ).toBe(true);
  });

  it.each([
    [
      'text and a file together',
      { text: 'x' },
      file(),
      BadRequestException,
      'not both',
    ],
    [
      'neither text nor a file',
      {},
      undefined,
      BadRequestException,
      'text or a file',
    ],
    [
      'an empty file',
      {},
      file({ buffer: Buffer.alloc(0) }),
      BadRequestException,
      'empty',
    ],
    [
      'a file type that is not allowed',
      {},
      file({ mimetype: 'text/html' }),
      UnsupportedMediaTypeException,
      "can't be shared",
    ],
  ] as const)(
    'rejects %s without saving',
    async (_case, body, upload, type, message) => {
      const { service, createWithRecipients } = setup();

      const error = await service
        .create(owner, { ...body, recipientIds: [bob] }, upload)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(type);
      expect((error as Error).message).toContain(message);
      expect(createWithRecipients).not.toHaveBeenCalled();
    },
  );
});

describe('SecretsService.create with a passphrase', () => {
  it('stores a hash of the passphrase, never the passphrase', async () => {
    const { service, saved } = setup();

    await service.create(owner, {
      text: 'x',
      recipientIds: [bob],
      passphrase: 'open sesame',
      maxAttempts: 3,
    });

    const { secret } = saved();
    expect(secret.maxAttempts).toBe(3);
    expect(JSON.stringify(secret)).not.toContain('open sesame');
    await expect(
      passwords.verify('open sesame', {
        hash: secret.passphraseHash!,
        salt: secret.passphraseSalt!,
      }),
    ).resolves.toBe(true);
  });

  it('leaves max attempts to the database default when not given', async () => {
    const { service, saved } = setup();

    await service.create(owner, {
      text: 'x',
      recipientIds: [bob],
      passphrase: 'open sesame',
    });

    expect(saved().secret.maxAttempts).toBeUndefined();
  });

  it('stores no passphrase fields without a passphrase, even if max attempts is sent', async () => {
    const { service, saved } = setup();

    await service.create(owner, {
      text: 'x',
      recipientIds: [bob],
      maxAttempts: 3,
    });

    expect(saved().secret).not.toHaveProperty('passphraseHash');
    expect(saved().secret).not.toHaveProperty('passphraseSalt');
    expect(saved().secret).not.toHaveProperty('maxAttempts');
  });
});
