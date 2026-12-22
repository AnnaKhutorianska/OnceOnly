import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import {
  CREATE_LIMIT_PER_MINUTE,
  REVEAL_LIMIT_PER_MINUTE,
} from '../src/secrets/secrets.controller.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

describe('secret rate limits (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let alice: TestUser;
  let bob: TestUser;

  const api = () => request(app.getHttpServer());
  const create = () =>
    api()
      .post('/api/secrets')
      .set('Cookie', alice.cookie)
      .field('text', 'x')
      .field('recipientIds[]', bob.id);
  const reveal = () =>
    api().post(`/api/secrets/${randomUUID()}/reveal`).set('Cookie', bob.cookie);

  beforeAll(async () => {
    ({ app, db } = await createTestApp({ rateLimits: true }));
    const users = testUsers(app, db);
    cleanup = users.cleanup;
    alice = await users.signUp('Alice');
    bob = await users.signUp('Bob');
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it(`allows ${CREATE_LIMIT_PER_MINUTE} creates a minute, then answers 429`, async () => {
    for (let i = 0; i < CREATE_LIMIT_PER_MINUTE; i++) {
      await create().expect(201);
    }

    const res = await create().expect(429);

    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('keeps other routes usable while creating is limited', async () => {
    await api()
      .get('/api/secrets/sent')
      .set('Cookie', alice.cookie)
      .expect(200);
  });

  it(`allows ${REVEAL_LIMIT_PER_MINUTE} reveals a minute, then answers 429`, async () => {
    for (let i = 0; i < REVEAL_LIMIT_PER_MINUTE; i++) {
      await reveal().expect(404);
    }

    await reveal().expect(429);
  });
});
