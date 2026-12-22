import type { INestApplication } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { eq, inArray, sql } from 'drizzle-orm';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import { secretRecipients, secrets, users } from '../src/db/schema.js';
import {
  DELETE_OLD_JOB,
  PURGE_EXPIRED_JOB,
  SecretsCleanupService,
} from '../src/secrets/secrets-cleanup.service.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

describe('secrets cleanup jobs (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let jobs: SecretsCleanupService;
  let alice: TestUser;
  let bob: TestUser;

  const sendText = async (to: TestUser = bob) =>
    (
      await request(app.getHttpServer())
        .post('/api/secrets')
        .set('Cookie', alice.cookie)
        .field('recipientIds[]', to.id)
        .field('text', 'clean me up')
        .expect(201)
    ).body.id as string;
  const expireDaysAgo = (id: string, days: number) =>
    db
      .update(secrets)
      .set({ expiresAt: sql`now() - make_interval(days => ${days})` })
      .where(eq(secrets.id, id));
  const stored = async (id: string) =>
    (
      await db
        .select({ ciphertext: secrets.ciphertext, purgedAt: secrets.purgedAt })
        .from(secrets)
        .where(eq(secrets.id, id))
    )[0];

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
    jobs = app.get(SecretsCleanupService);
    const testers = testUsers(app, db);
    cleanup = testers.cleanup;
    [alice, bob] = await Promise.all(['Alice', 'Bob'].map(testers.signUp));
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('registers both jobs with the scheduler', () => {
    const registry = app.get(SchedulerRegistry);

    expect(registry.getCronJob(PURGE_EXPIRED_JOB)).toBeDefined();
    expect(registry.getCronJob(DELETE_OLD_JOB)).toBeDefined();
  });

  it('purges expired secrets and leaves live ones alone', async () => {
    const [expired, live] = await Promise.all([sendText(), sendText()]);
    await expireDaysAgo(expired, 0);

    expect(await jobs.purgeExpired()).toBeGreaterThanOrEqual(1);

    expect(await stored(expired)).toEqual({
      ciphertext: null,
      purgedAt: expect.any(Date),
    });
    expect((await stored(live))!.ciphertext).not.toBeNull();
  });

  it('purges secrets nobody can open any more', async () => {
    const testers = testUsers(app, db);
    const gone = await testers.signUp('Gone');
    const id = await sendText(gone);
    await db.delete(users).where(eq(users.id, gone.id));

    await jobs.purgeExpired();

    expect((await stored(id))!.ciphertext).toBeNull();
  });

  it('deletes secrets 30 days after expiry, with their recipients', async () => {
    const [old, recent] = await Promise.all([sendText(), sendText()]);
    await Promise.all([expireDaysAgo(old, 31), expireDaysAgo(recent, 29)]);

    expect(await jobs.deleteOld()).toBeGreaterThanOrEqual(1);

    expect(await stored(old)).toBeUndefined();
    expect(await stored(recent)).toBeDefined();
    const recipients = await db
      .select({ secretId: secretRecipients.secretId })
      .from(secretRecipients)
      .where(inArray(secretRecipients.secretId, [old, recent]));
    expect(recipients).toEqual([{ secretId: recent }]);
  });
});
