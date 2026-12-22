import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import { secrets } from '../src/db/schema.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

describe('DELETE /api/secrets/:id (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let alice: TestUser;
  let bob: TestUser;
  let carol: TestUser;

  const api = () => request(app.getHttpServer());
  const revoke = (user: TestUser, id: string) =>
    api().delete(`/api/secrets/${id}`).set('Cookie', user.cookie);
  const sendText = async (to: TestUser[]) => {
    const req = api().post('/api/secrets').set('Cookie', alice.cookie);
    for (const user of to) req.field('recipientIds[]', user.id);
    return (await req.field('text', 'revoke me').expect(201)).body.id as string;
  };
  const stored = async (id: string) =>
    (
      await db
        .select({ ciphertext: secrets.ciphertext, purgedAt: secrets.purgedAt })
        .from(secrets)
        .where(eq(secrets.id, id))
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

  it('purges the ciphertext for every recipient', async () => {
    const id = await sendText([bob, carol]);

    const res = await revoke(alice, id).expect(204);

    expect(res.body).toEqual({});
    expect(await stored(id)).toEqual({
      ciphertext: null,
      purgedAt: expect.any(Date),
    });
    for (const user of [bob, carol]) {
      await api()
        .post(`/api/secrets/${id}/reveal`)
        .set('Cookie', user.cookie)
        .expect(410);
      await api()
        .get(`/api/secrets/${id}`)
        .set('Cookie', user.cookie)
        .expect(404);
    }
  });

  it('shows unread recipients as expired in Sent', async () => {
    const id = await sendText([bob, carol]);
    await api()
      .post(`/api/secrets/${id}/reveal`)
      .set('Cookie', bob.cookie)
      .expect(200);

    await revoke(alice, id).expect(204);

    const sent = await api()
      .get('/api/secrets/sent')
      .set('Cookie', alice.cookie)
      .expect(200);
    const item = sent.body.find((secret: { id: string }) => secret.id === id);
    expect(
      item.recipients.map((r: { id: string; status: string }) => [
        r.id,
        r.status,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [bob.id, 'read'],
        [carol.id, 'expired'],
      ]),
    );
  });

  it('answers 204 when revoked twice', async () => {
    const id = await sendText([bob]);
    await revoke(alice, id).expect(204);
    const { purgedAt } = await stored(id);

    await revoke(alice, id).expect(204);

    expect((await stored(id)).purgedAt).toEqual(purgedAt);
  });

  it('answers 404 to recipients and strangers and keeps the secret', async () => {
    const id = await sendText([bob]);

    for (const user of [bob, carol]) {
      const res = await revoke(user, id).expect(404);
      expect(res.body.message).toBe('Secret not found');
    }

    expect((await stored(id)).ciphertext).not.toBeNull();
  });

  it('answers 404 for unknown and malformed ids', async () => {
    await revoke(alice, randomUUID()).expect(404);
    await revoke(alice, 'not-a-uuid').expect(404);
  });

  it('requires authentication', async () => {
    await api().delete(`/api/secrets/${randomUUID()}`).expect(401);
  });
});
