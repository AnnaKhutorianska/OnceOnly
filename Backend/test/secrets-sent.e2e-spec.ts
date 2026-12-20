import type { INestApplication } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import { secretRecipients, secrets } from '../src/db/schema.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

type SentRecipient = { id: string; status: string; readAt: string | null };
type SentItem = { id: string; recipients: SentRecipient[] };

describe('GET /api/secrets/sent (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let alice: TestUser;
  let bob: TestUser;
  let carol: TestUser;

  const api = () => request(app.getHttpServer());
  const sentBy = (user: TestUser) =>
    api().get('/api/secrets/sent').set('Cookie', user.cookie);
  const send = (to: TestUser[]) => {
    const req = api().post('/api/secrets').set('Cookie', alice.cookie);
    for (const user of to) req.field('recipientIds[]', user.id);
    return req;
  };
  const sendText = async (to: TestUser[]) =>
    (await send(to).field('text', 'secret text').expect(201)).body.id as string;
  const markRead = (secretId: string, user: TestUser) =>
    db
      .update(secretRecipients)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(secretRecipients.secretId, secretId),
          eq(secretRecipients.userId, user.id),
        ),
      );
  const statuses = (item: SentItem) =>
    Object.fromEntries(item.recipients.map((r) => [r.id, r.status]));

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

  it("shows each recipient's status for every secret sent, newest first", async () => {
    const sharedId = await sendText([bob, carol]);
    await markRead(sharedId, bob);

    const expiredId = await sendText([bob, carol]);
    await markRead(expiredId, carol);
    await db
      .update(secrets)
      .set({ expiresAt: sql`now() - interval '1 second'` })
      .where(eq(secrets.id, expiredId));

    const purgedId = await sendText([carol]);
    await db
      .update(secrets)
      .set({ ciphertext: null, purgedAt: new Date() })
      .where(eq(secrets.id, purgedId));

    const fileId = (
      await send([bob])
        .attach('file', Buffer.from('DB_PASSWORD=hunter2'), 'prod.env')
        .field('passphrase', 'open sesame')
        .expect(201)
    ).body.id as string;

    const res = await sentBy(alice).expect(200);
    const items = res.body as SentItem[];

    expect(res.headers['cache-control']).toBe('no-store');
    expect(items.map((item) => item.id)).toEqual([
      fileId,
      purgedId,
      expiredId,
      sharedId,
    ]);
    const [file, purged, expired, shared] = items;

    expect(statuses(shared!)).toEqual({
      [bob.id]: 'read',
      [carol.id]: 'pending',
    });
    expect(statuses(expired!)).toEqual({
      [bob.id]: 'expired',
      [carol.id]: 'read',
    });
    expect(statuses(purged!)).toEqual({ [carol.id]: 'expired' });
    expect(statuses(file!)).toEqual({ [bob.id]: 'pending' });

    expect(shared!.recipients.map((r) => r.id)).toEqual([bob.id, carol.id]);
    expect(shared!.recipients[0]).toEqual({
      id: bob.id,
      email: bob.email,
      displayName: 'Bob',
      status: 'read',
      readAt: expect.any(String),
    });
    expect(shared!.recipients[1]!.readAt).toBeNull();
    expect(file).toMatchObject({
      kind: 'file',
      fileName: 'prod.env',
      sizeBytes: 19,
      requiresPassphrase: true,
      sentAt: expect.any(String),
      expiresAt: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toMatch(
      /ciphertext|authTag|iv"|passphraseHash|passphraseSalt|hunter2|secret text/,
    );
  });

  it("doesn't show secrets sent by others", async () => {
    expect((await sentBy(bob).expect(200)).body).toEqual([]);
  });

  it('answers 401 when not signed in', async () => {
    await api().get('/api/secrets/sent').expect(401);
  });
});
