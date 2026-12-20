import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import { secretRecipients, secrets, users } from '../src/db/schema.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

const SECRET_TEXT = 'the wifi password is hunter2';

describe('POST /api/secrets/:id/reveal (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let alice: TestUser;
  let bob: TestUser;
  let carol: TestUser;
  let dave: TestUser;

  const api = () => request(app.getHttpServer());
  const reveal = (user: TestUser, id: string) =>
    api().post(`/api/secrets/${id}/reveal`).set('Cookie', user.cookie);
  const send = (to: TestUser[]) => {
    const req = api().post('/api/secrets').set('Cookie', alice.cookie);
    for (const user of to) req.field('recipientIds[]', user.id);
    return req;
  };
  const sendText = async (to: TestUser[]) =>
    (await send(to).field('text', SECRET_TEXT).expect(201)).body.id as string;
  const readAtOf = async (secretId: string, user: TestUser) =>
    (
      await db
        .select({ readAt: secretRecipients.readAt })
        .from(secretRecipients)
        .where(
          and(
            eq(secretRecipients.secretId, secretId),
            eq(secretRecipients.userId, user.id),
          ),
        )
    )[0]!.readAt;

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
    const users = testUsers(app, db);
    cleanup = users.cleanup;
    [alice, bob, carol, dave] = await Promise.all(
      ['Alice', 'Bob', 'Carol', 'Dave'].map(users.signUp),
    );
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('reveals the text once, then answers 410', async () => {
    const id = await sendText([bob]);

    const first = await reveal(bob, id).expect(200);

    expect(first.body).toEqual({ text: SECRET_TEXT });
    expect(first.headers['cache-control']).toBe('no-store');
    expect(await readAtOf(id, bob)).toBeInstanceOf(Date);

    const second = await reveal(bob, id).expect(410);
    expect(second.body.message).toBe(
      'This secret was already opened or has expired',
    );
    await api().get(`/api/secrets/${id}`).set('Cookie', bob.cookie).expect(404);
  });

  it('burns the secret only for the recipient who opened it', async () => {
    const id = await sendText([bob, carol]);

    await reveal(bob, id).expect(200);

    expect(await readAtOf(id, carol)).toBeNull();
    expect((await reveal(carol, id).expect(200)).body.text).toBe(SECRET_TEXT);
    await reveal(carol, id).expect(410);
  });

  it('lets exactly one of several parallel reveals by the same user succeed', async () => {
    const id = await sendText([bob]);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => reveal(bob, id)),
    );

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 410, 410, 410, 410,
    ]);
  });

  it('answers 404 to the sender, non-recipients and unknown or malformed ids', async () => {
    const id = await sendText([bob]);

    for (const [user, target] of [
      [alice, id],
      [dave, id],
      [bob, randomUUID()],
      [bob, 'not-a-uuid'],
    ] as const) {
      const res = await reveal(user, target).expect(404);
      expect(res.body.message).toBe('Secret not found');
    }
    expect(await readAtOf(id, bob)).toBeNull();
  });

  it.each([
    ['expired', { expiresAt: sql`now() - interval '1 second'` }],
    ['purged', { ciphertext: null, purgedAt: new Date() }],
  ] as const)('answers 410 for a secret that was %s', async (_case, change) => {
    const id = await sendText([bob]);
    await db.update(secrets).set(change).where(eq(secrets.id, id));

    await reveal(bob, id).expect(410);
  });

  describe('a file secret', () => {
    const binary = (req: request.Test) =>
      req.buffer(true).parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    const sendFile = async (
      content: Buffer,
      filename: string,
      contentType: string,
    ) =>
      (
        await send([bob])
          .attach('file', content, { filename, contentType })
          .expect(201)
      ).body.id as string;

    it('downloads the exact bytes as an attachment, once', async () => {
      const content = Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255]);
      const id = await sendFile(
        content,
        'пароль.bin',
        'application/octet-stream',
      );

      const res = await binary(
        reveal(bob, id).set('Origin', 'http://localhost:3000'),
      ).expect(200);

      expect(Buffer.isBuffer(res.body)).toBe(true);
      expect((res.body as Buffer).equals(content)).toBe(true);
      expect(res.headers['content-type']).toBe('application/octet-stream');
      expect(res.headers['content-length']).toBe(String(content.length));
      expect(res.headers['content-disposition']).toBe(
        `attachment; filename="??????.bin"; filename*=UTF-8''${encodeURIComponent('пароль.bin')}`,
      );
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers['access-control-expose-headers']).toContain(
        'Content-Disposition',
      );

      await reveal(bob, id).expect(410);
    });

    it('forces a download even for a type browsers would render', async () => {
      const id = await sendFile(
        Buffer.from('notes'),
        'notes.txt',
        'text/plain',
      );

      const res = await binary(reveal(bob, id)).expect(200);

      expect(res.headers['content-type']).toBe('text/plain');
      expect(res.headers['content-disposition']).toMatch(/^attachment;/);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect((res.body as Buffer).toString()).toBe('notes');
    });
  });

  it("rolls back when decryption fails, so the recipient's view isn't lost", async () => {
    const id = await sendText([bob]);
    await db
      .update(secrets)
      .set({ ciphertext: Buffer.from('corrupted') })
      .where(eq(secrets.id, id));

    await reveal(bob, id).expect(500);

    expect(await readAtOf(id, bob)).toBeNull();
  });

  it('answers 401 when not signed in', async () => {
    await api().post(`/api/secrets/${randomUUID()}/reveal`).expect(401);
  });

  describe('purge after the last reader', () => {
    const stored = async (id: string) =>
      (await db.select().from(secrets).where(eq(secrets.id, id)))[0]!;
    const expectPurged = async (id: string) => {
      const secret = await stored(id);
      expect(secret.ciphertext).toBeNull();
      expect(secret.purgedAt).toBeInstanceOf(Date);
      expect(secret.iv).toBeInstanceOf(Buffer);
    };

    it('deletes the ciphertext when the only recipient reads it, keeping the row for the sender', async () => {
      const id = await sendText([bob]);

      await reveal(bob, id).expect(200);

      await expectPurged(id);
      const sent = await api()
        .get('/api/secrets/sent')
        .set('Cookie', alice.cookie)
        .expect(200);
      const item = sent.body.find((s: { id: string }) => s.id === id);
      expect(item.recipients[0].status).toBe('read');
    });

    it('keeps the ciphertext until every recipient has read it', async () => {
      const id = await sendText([bob, carol]);

      await reveal(bob, id).expect(200);
      expect((await stored(id)).ciphertext).toBeInstanceOf(Buffer);
      expect((await stored(id)).purgedAt).toBeNull();

      await reveal(carol, id).expect(200);
      await expectPurged(id);
    });

    it('serves two recipients revealing at the same time, then purges once', async () => {
      const id = await sendText([bob, carol]);

      const [bobRes, carolRes] = await Promise.all([
        reveal(bob, id),
        reveal(carol, id),
      ]);

      expect(bobRes.status).toBe(200);
      expect(carolRes.status).toBe(200);
      expect(bobRes.body.text).toBe(SECRET_TEXT);
      expect(carolRes.body.text).toBe(SECRET_TEXT);
      await expectPurged(id);
    });

    it("doesn't wait for a recipient whose account was deleted", async () => {
      const extraUsers = testUsers(app, db);
      const erin = await extraUsers.signUp('Erin');
      const id = await sendText([bob, erin]);
      await db.delete(users).where(eq(users.id, erin.id));

      await reveal(bob, id).expect(200);

      await expectPurged(id);
    });

    it("doesn't purge when decryption fails", async () => {
      const id = await sendText([bob]);
      await db
        .update(secrets)
        .set({ ciphertext: Buffer.from('corrupted') })
        .where(eq(secrets.id, id));

      await reveal(bob, id).expect(500);

      expect((await stored(id)).purgedAt).toBeNull();
    });
  });

  describe('with a passphrase', () => {
    const PASSPHRASE = 'open sesame';
    const sendProtected = async (to: TestUser[], maxAttempts = 3) =>
      (
        await send(to)
          .field('text', SECRET_TEXT)
          .field('passphrase', PASSPHRASE)
          .field('maxAttempts', String(maxAttempts))
          .expect(201)
      ).body.id as string;
    const revealWith = (user: TestUser, id: string, passphrase?: string) =>
      reveal(user, id).send(passphrase === undefined ? {} : { passphrase });
    const recipientRow = async (id: string, user: TestUser) =>
      (
        await db
          .select()
          .from(secretRecipients)
          .where(
            and(
              eq(secretRecipients.secretId, id),
              eq(secretRecipients.userId, user.id),
            ),
          )
      )[0]!;

    it('reveals with the right passphrase', async () => {
      const id = await sendProtected([bob]);

      const res = await revealWith(bob, id, PASSPHRASE).expect(200);

      expect(res.body).toEqual({ text: SECRET_TEXT });
      await revealWith(bob, id, PASSPHRASE).expect(410);
    });

    it('asks for the passphrase without counting an attempt', async () => {
      const id = await sendProtected([bob]);

      const res = await revealWith(bob, id).expect(403);

      expect(res.body).toMatchObject({
        message: 'This secret needs a passphrase',
        attemptsLeft: 3,
      });
      expect(await recipientRow(id, bob)).toMatchObject({
        failedAttempts: 0,
        readAt: null,
      });
    });

    it('counts wrong passphrases down, then locks the recipient out', async () => {
      const id = await sendProtected([bob, carol]);

      const first = await revealWith(bob, id, 'wrong').expect(403);
      const second = await revealWith(bob, id, 'wrong').expect(403);
      const third = await revealWith(bob, id, 'wrong').expect(403);

      expect(first.body).toMatchObject({
        message: 'Wrong passphrase',
        attemptsLeft: 2,
      });
      expect(second.body.attemptsLeft).toBe(1);
      expect(third.body).toMatchObject({
        message:
          'Too many wrong passphrases. This secret is no longer available to you.',
        attemptsLeft: 0,
      });
      expect(await recipientRow(id, bob)).toMatchObject({ failedAttempts: 3 });
      expect((await recipientRow(id, bob)).readAt).toBeInstanceOf(Date);

      await revealWith(bob, id, PASSPHRASE).expect(410);
      expect(
        (await revealWith(carol, id, PASSPHRASE).expect(200)).body.text,
      ).toBe(SECRET_TEXT);
    });

    it('purges the secret when the last unread recipient is locked out', async () => {
      const id = await sendProtected([bob], 1);

      await revealWith(bob, id, 'wrong').expect(403);

      const [secret] = await db
        .select()
        .from(secrets)
        .where(eq(secrets.id, id));
      expect(secret!.ciphertext).toBeNull();
      expect(secret!.purgedAt).toBeInstanceOf(Date);
    });

    it('still reveals after a wrong guess that is under the limit', async () => {
      const id = await sendProtected([bob]);

      await revealWith(bob, id, 'wrong').expect(403);

      expect(
        (await revealWith(bob, id, PASSPHRASE).expect(200)).body.text,
      ).toBe(SECRET_TEXT);
    });

    it('protects file secrets the same way', async () => {
      const id = (
        await send([bob])
          .attach('file', Buffer.from('data'), 'a.txt')
          .field('passphrase', PASSPHRASE)
          .expect(201)
      ).body.id as string;

      await revealWith(bob, id).expect(403);
      const res = await revealWith(bob, id, PASSPHRASE).expect(200);

      expect(res.headers['content-disposition']).toMatch(/^attachment;/);
    });

    it('answers 400 for a passphrase over 128 characters without counting it', async () => {
      const id = await sendProtected([bob]);

      await revealWith(bob, id, 'x'.repeat(129)).expect(400);

      expect((await recipientRow(id, bob)).failedAttempts).toBe(0);
    });
  });
});
