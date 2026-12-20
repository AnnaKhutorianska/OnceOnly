import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import { secretRecipients, secrets } from '../src/db/schema.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

describe('GET /api/secrets/:id (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let alice: TestUser;
  let bob: TestUser;
  let carol: TestUser;

  const api = () => request(app.getHttpServer());
  const metadata = (user: TestUser, id: string) =>
    api().get(`/api/secrets/${id}`).set('Cookie', user.cookie);
  const sendText = async (to: TestUser[]) => {
    const req = api()
      .post('/api/secrets')
      .set('Cookie', alice.cookie)
      .field('text', 'secret text');
    for (const user of to) req.field('recipientIds[]', user.id);
    return (await req.expect(201)).body.id as string;
  };
  const bobsRow = async (secretId: string) =>
    (
      await db
        .select()
        .from(secretRecipients)
        .where(
          and(
            eq(secretRecipients.secretId, secretId),
            eq(secretRecipients.userId, bob.id),
          ),
        )
    )[0]!;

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

  it('returns the same metadata as the inbox, and changes nothing', async () => {
    const id = await sendText([bob]);

    const first = await metadata(bob, id).expect(200);
    const second = await metadata(bob, id).expect(200);
    const inbox = await api()
      .get('/api/secrets/inbox')
      .set('Cookie', bob.cookie)
      .expect(200);

    expect(first.headers['cache-control']).toBe('no-store');
    expect(first.body).toEqual(
      inbox.body.find((item: { id: string }) => item.id === id),
    );
    expect(second.body).toEqual(first.body);
    expect(first.body).not.toHaveProperty('ciphertext');
    expect(await bobsRow(id)).toMatchObject({
      readAt: null,
      failedAttempts: 0,
    });
  });

  it('answers the same 404 to the sender and to non-recipients', async () => {
    const id = await sendText([bob]);

    for (const user of [alice, carol]) {
      const res = await metadata(user, id).expect(404);
      expect(res.body.message).toBe('Secret not found');
    }
  });

  it.each<[string, (id: string) => Promise<unknown>]>([
    [
      'already read by the recipient',
      (id) =>
        db
          .update(secretRecipients)
          .set({ readAt: new Date() })
          .where(
            and(
              eq(secretRecipients.secretId, id),
              eq(secretRecipients.userId, bob.id),
            ),
          ),
    ],
    [
      'expired',
      (id) =>
        db
          .update(secrets)
          .set({ expiresAt: sql`now() - interval '1 second'` })
          .where(eq(secrets.id, id)),
    ],
    [
      'purged',
      (id) =>
        db
          .update(secrets)
          .set({ ciphertext: null, purgedAt: new Date() })
          .where(eq(secrets.id, id)),
    ],
  ])('answers 404 for a secret %s', async (_case, change) => {
    const id = await sendText([bob]);
    await change(id);

    const res = await metadata(bob, id).expect(404);
    expect(res.body.message).toBe('Secret not found');
  });

  it.each([
    ['an unknown id', randomUUID()],
    ['a malformed id', 'not-a-uuid'],
  ])('answers the same 404 for %s', async (_case, id) => {
    const res = await metadata(bob, id).expect(404);
    expect(res.body.message).toBe('Secret not found');
  });

  it('answers 401 when not signed in', async () => {
    await api().get(`/api/secrets/${randomUUID()}`).expect(401);
  });
});
