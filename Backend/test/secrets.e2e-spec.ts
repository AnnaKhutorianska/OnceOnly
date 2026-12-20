import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PasswordService } from '../src/auth/password.service.js';
import { CryptoService } from '../src/crypto/crypto.service.js';
import type { Database } from '../src/db/database.module.js';
import { secretRecipients, secrets, users } from '../src/db/schema.js';

const run = randomUUID().slice(0, 8);
const emails = {
  alice: `e2e-sec-alice-${run}@example.com`,
  bob: `e2e-sec-bob-${run}@example.com`,
};
const password = 'correct horse';
const SECRET_TEXT = 'the wifi password is hunter2';

describe('POST /api/secrets (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let crypto: CryptoService;
  let aliceId: string;
  let bobId: string;
  let cookie: string;

  const api = () => request(app.getHttpServer());
  const create = () => api().post('/api/secrets').set('Cookie', cookie);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { appUrl: 'http://localhost:3000' });
    await app.init();
    db = app.get<Database>(getDrizzleToken());
    crypto = app.get(CryptoService);

    const register = async (email: string, displayName: string) =>
      (
        await api()
          .post('/api/auth/register')
          .send({ email, password, displayName })
          .expect(201)
      ).body.id as string;
    aliceId = await register(emails.alice, 'Alice');
    bobId = await register(emails.bob, 'Bob');

    const login = await api()
      .post('/api/auth/login')
      .send({ email: emails.alice, password })
      .expect(200);
    cookie = (login.headers['set-cookie'] as unknown as string[])[0]!.split(
      ';',
    )[0]!;
  });

  afterAll(async () => {
    await db.delete(users).where(inArray(users.email, Object.values(emails)));
    await app.close();
  });

  it('stores an encrypted secret and an unread row per recipient', async () => {
    const res = await create()
      .field('text', SECRET_TEXT)
      .field('recipientIds[]', bobId)
      .field('ttlMinutes', '60')
      .expect(201);

    expect(res.headers['cache-control']).toBe('no-store');
    expect(Object.keys(res.body).sort()).toEqual(['expiresAt', 'id']);
    const { id } = res.body as { id: string };

    const [secret] = await db.select().from(secrets).where(eq(secrets.id, id));
    expect(secret).toMatchObject({
      ownerId: aliceId,
      kind: 'text',
      sizeBytes: Buffer.byteLength(SECRET_TEXT),
      purgedAt: null,
    });
    expect(secret!.ciphertext!.toString('utf8')).not.toContain('hunter2');
    expect(
      crypto
        .decrypt(
          {
            ciphertext: secret!.ciphertext!,
            iv: secret!.iv,
            authTag: secret!.authTag,
          },
          Buffer.from(id),
        )
        .toString(),
    ).toBe(SECRET_TEXT);
    const minutesLeft = (secret!.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutesLeft).toBeGreaterThan(59);
    expect(minutesLeft).toBeLessThanOrEqual(60);

    const recipients = await db
      .select()
      .from(secretRecipients)
      .where(eq(secretRecipients.secretId, id));
    expect(recipients).toEqual([
      expect.objectContaining({
        userId: bobId,
        readAt: null,
        failedAttempts: 0,
      }),
    ]);
  });

  it('accepts recipientIds as a repeated plain field too', async () => {
    await create()
      .field('text', SECRET_TEXT)
      .field('recipientIds', bobId)
      .expect(201);
  });

  it.each([
    [
      'empty text',
      { text: '   ', recipientIds: () => [bobId] },
      'Enter the secret text',
    ],
    [
      'no recipients',
      { text: 'x', recipientIds: () => [] },
      'at least one recipient',
    ],
    [
      'a malformed recipient id',
      { text: 'x', recipientIds: () => ['bob'] },
      'user id',
    ],
    [
      'the sender as recipient',
      { text: 'x', recipientIds: () => [aliceId] },
      'yourself',
    ],
    [
      'an unknown recipient',
      { text: 'x', recipientIds: () => [randomUUID()] },
      'no longer exists',
    ],
  ])('answers 400 for %s and saves nothing', async (_case, input, message) => {
    const before = await db
      .select()
      .from(secrets)
      .where(eq(secrets.ownerId, aliceId));

    let req = create().field('text', input.text);
    for (const id of input.recipientIds())
      req = req.field('recipientIds[]', id);
    const res = await req.expect(400);

    expect(JSON.stringify(res.body)).toContain(message);
    expect(
      await db.select().from(secrets).where(eq(secrets.ownerId, aliceId)),
    ).toHaveLength(before.length);
  });

  it('answers 401 with no-store when not signed in', async () => {
    const res = await api()
      .post('/api/secrets')
      .field('text', SECRET_TEXT)
      .field('recipientIds[]', bobId)
      .expect(401);

    expect(res.headers['cache-control']).toBe('no-store');
  });

  describe('with a file', () => {
    const MAX_FILE_BYTES = 10 * 1024 * 1024;

    it('stores the file encrypted, keeping a non-ASCII name', async () => {
      const content = Buffer.from('DB_PASSWORD=hunter2\n');
      const res = await create()
        .field('recipientIds[]', bobId)
        .attach('file', content, {
          filename: 'пароль.env',
          contentType: 'application/octet-stream',
        })
        .expect(201);

      const { id } = res.body as { id: string };
      const [secret] = await db
        .select()
        .from(secrets)
        .where(eq(secrets.id, id));
      expect(secret).toMatchObject({
        kind: 'file',
        fileName: 'пароль.env',
        mimeType: 'application/octet-stream',
        sizeBytes: content.length,
      });
      expect(secret!.ciphertext!.includes('hunter2')).toBe(false);
      expect(
        crypto
          .decrypt(
            {
              ciphertext: secret!.ciphertext!,
              iv: secret!.iv,
              authTag: secret!.authTag,
            },
            Buffer.from(id),
          )
          .equals(content),
      ).toBe(true);
    });

    it('accepts a file of exactly the maximum size', async () => {
      await create()
        .field('recipientIds[]', bobId)
        .attach('file', Buffer.alloc(MAX_FILE_BYTES, 1), 'max.zip')
        .expect(201);
    });

    it('answers 413 for a file over the maximum size', async () => {
      await create()
        .field('recipientIds[]', bobId)
        .attach('file', Buffer.alloc(MAX_FILE_BYTES + 1, 1), 'big.zip')
        .expect(413);
    });

    it('answers 415 for a file type that is not allowed', async () => {
      const res = await create()
        .field('recipientIds[]', bobId)
        .attach('file', Buffer.from('<script>'), {
          filename: 'page.html',
          contentType: 'text/html',
        })
        .expect(415);

      expect(res.body.message).toBe("This file type can't be shared");
    });

    it.each([
      [
        'text and a file together',
        (r: request.Test) =>
          r
            .field('text', SECRET_TEXT)
            .attach('file', Buffer.from('x'), 'a.txt'),
      ],
      [
        'an empty file',
        (r: request.Test) => r.attach('file', Buffer.alloc(0), 'empty.txt'),
      ],
      [
        'two files',
        (r: request.Test) =>
          r
            .attach('file', Buffer.from('a'), 'a.txt')
            .attach('file', Buffer.from('b'), 'b.txt'),
      ],
      [
        'a file under another field name',
        (r: request.Test) => r.attach('upload', Buffer.from('a'), 'a.txt'),
      ],
    ])('answers 400 for %s', async (_case, build) => {
      await build(create().field('recipientIds[]', bobId)).expect(400);
    });
  });

  describe('with a passphrase', () => {
    const storedSecret = async (id: string) =>
      (await db.select().from(secrets).where(eq(secrets.id, id)))[0]!;

    it('stores a salted hash and max attempts', async () => {
      const res = await create()
        .field('text', SECRET_TEXT)
        .field('recipientIds[]', bobId)
        .field('passphrase', 'open sesame')
        .field('maxAttempts', '3')
        .expect(201);

      const secret = await storedSecret(res.body.id);
      expect(secret.maxAttempts).toBe(3);
      expect(secret.passphraseHash).not.toContain('open sesame');
      await expect(
        app.get(PasswordService).verify('open sesame', {
          hash: secret.passphraseHash!,
          salt: secret.passphraseSalt!,
        }),
      ).resolves.toBe(true);
    });

    it('treats empty passphrase and max attempts fields as not set', async () => {
      const res = await create()
        .field('text', SECRET_TEXT)
        .field('recipientIds[]', bobId)
        .field('passphrase', '')
        .field('maxAttempts', '')
        .expect(201);

      expect(await storedSecret(res.body.id)).toMatchObject({
        passphraseHash: null,
        passphraseSalt: null,
        maxAttempts: 5,
      });
    });

    it.each([
      ['a passphrase under 4 characters', { passphrase: 'abc' }, 'at least 4'],
      [
        'a passphrase over 128 characters',
        { passphrase: 'x'.repeat(129) },
        'passphrase',
      ],
      [
        'max attempts of 0',
        { passphrase: 'open sesame', maxAttempts: '0' },
        'maxAttempts',
      ],
      [
        'max attempts over 10',
        { passphrase: 'open sesame', maxAttempts: '11' },
        'maxAttempts',
      ],
    ])('answers 400 for %s', async (_case, fields, message) => {
      let req = create()
        .field('text', SECRET_TEXT)
        .field('recipientIds[]', bobId);
      for (const [name, value] of Object.entries(fields))
        req = req.field(name, value);

      const res = await req.expect(400);

      expect(JSON.stringify(res.body)).toContain(message);
    });
  });
});
