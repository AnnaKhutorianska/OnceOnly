import type { INestApplication } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import { secretRecipients, secrets } from '../src/db/schema.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

describe('GET /api/secrets/inbox (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let alice: TestUser;
  let bob: TestUser;
  let carol: TestUser;

  const api = () => request(app.getHttpServer());
  const inboxOf = (user: TestUser) =>
    api().get('/api/secrets/inbox').set('Cookie', user.cookie);
  const send = (to: TestUser[]) => {
    const req = api().post('/api/secrets').set('Cookie', alice.cookie);
    for (const user of to) req.field('recipientIds[]', user.id);
    return req;
  };
  const sendText = async (to: TestUser[]) =>
    (await send(to).field('text', 'secret text').expect(201)).body.id as string;

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
    const users = testUsers(app, db);
    cleanup = users.cleanup;
    [alice, bob, carol] = await Promise.all(
      ['Alice', 'Bob', 'Carol'].map(users.signUp),
    );
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it("lists only the recipient's unread, live secrets, newest first, without content", async () => {
    const textId = await sendText([bob, carol]);
    const fileRes = await send([bob])
      .attach('file', Buffer.from('DB_PASSWORD=hunter2'), {
        filename: 'prod.env',
        contentType: 'application/octet-stream',
      })
      .field('passphrase', 'open sesame')
      .expect(201);
    const fileId = fileRes.body.id as string;
    await sendText([carol]);

    const readId = await sendText([bob]);
    await db
      .update(secretRecipients)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(secretRecipients.secretId, readId),
          eq(secretRecipients.userId, bob.id),
        ),
      );
    const expiredId = await sendText([bob]);
    await db
      .update(secrets)
      .set({ expiresAt: sql`now() - interval '1 second'` })
      .where(eq(secrets.id, expiredId));
    const purgedId = await sendText([bob]);
    await db
      .update(secrets)
      .set({ ciphertext: null, purgedAt: new Date() })
      .where(eq(secrets.id, purgedId));

    const res = await inboxOf(bob).expect(200);

    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.map((item: { id: string }) => item.id)).toEqual([
      fileId,
      textId,
    ]);
    const sender = { id: alice.id, email: alice.email, displayName: 'Alice' };
    expect(res.body[0]).toEqual({
      id: fileId,
      kind: 'file',
      fileName: 'prod.env',
      sizeBytes: 19,
      sentAt: expect.any(String),
      expiresAt: expect.any(String),
      requiresPassphrase: true,
      sender,
    });
    expect(res.body[1]).toMatchObject({
      id: textId,
      kind: 'text',
      fileName: null,
      sizeBytes: 11,
      requiresPassphrase: false,
      sender,
    });
    expect(JSON.stringify(res.body)).not.toMatch(
      /ciphertext|authTag|iv"|passphraseHash|passphraseSalt|hunter2/,
    );
  });

  it("doesn't list secrets the user sent", async () => {
    await sendText([bob]);

    expect((await inboxOf(alice).expect(200)).body).toEqual([]);
  });

  it('answers 401 when not signed in', async () => {
    await api().get('/api/secrets/inbox').expect(401);
  });
});
