import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { Database } from '../src/db/database.module.js';
import { users } from '../src/db/schema.js';

const run = randomUUID().slice(0, 8);
const alice = {
  email: `e2e-alice-${run}@example.com`,
  password: 'correct horse',
  displayName: 'Alice',
};
const bob = {
  email: `e2e-bob-${run}@example.com`,
  password: 'battery staple',
  displayName: 'Bob',
};

const authCookieFrom = (res: request.Response) => {
  const cookies = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = cookies?.find((c) => c.startsWith('access_token='));
  return cookie?.split(';')[0];
};

describe('auth flow (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let aliceId: string;
  let bobId: string;
  let cookie: string;

  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { appUrl: 'http://localhost:3000' });
    await app.init();
    db = app.get<Database>(getDrizzleToken());
  });

  afterAll(async () => {
    await db
      .delete(users)
      .where(inArray(users.email, [alice.email, bob.email]));
    await app.close();
  });

  it('registers users without exposing password fields', async () => {
    const res = await api().post('/api/auth/register').send(alice).expect(201);

    expect(res.body).toEqual({
      id: expect.any(String),
      email: alice.email,
      displayName: 'Alice',
      createdAt: expect.any(String),
    });
    expect(authCookieFrom(res)).toBeUndefined();
    aliceId = res.body.id;

    bobId = (await api().post('/api/auth/register').send(bob).expect(201)).body
      .id;
  });

  it('rejects a second account with the same email in another case', async () => {
    await api()
      .post('/api/auth/register')
      .send({ ...alice, email: alice.email.toUpperCase() })
      .expect(409);
  });

  it('rejects a wrong password without setting a cookie', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: alice.email, password: 'wrong horse' })
      .expect(401);

    expect(authCookieFrom(res)).toBeUndefined();
  });

  it('logs in and sets the auth cookie', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ email: alice.email, password: alice.password })
      .expect(200);

    expect(res.body).toMatchObject({ id: aliceId, email: alice.email });
    cookie = authCookieFrom(res)!;
    expect(cookie).toMatch(/^access_token=.+/);
  });

  it('returns the signed-in user from me', async () => {
    const res = await api()
      .get('/api/auth/me')
      .set('Cookie', cookie)
      .expect(200);

    expect(res.body).toMatchObject({ id: aliceId, email: alice.email });
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('looks up another user by exact email', async () => {
    const res = await api()
      .get('/api/users/lookup')
      .query({ email: bob.email })
      .set('Cookie', cookie)
      .expect(200);

    expect(res.body).toEqual({
      id: bobId,
      email: bob.email,
      displayName: 'Bob',
    });

    await api()
      .get('/api/users/lookup')
      .query({ email: `nobody-${run}@example.com` })
      .set('Cookie', cookie)
      .expect(404);
  });

  it('logs out by expiring the cookie, after which me is 401', async () => {
    const res = await api()
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    expect(authCookieFrom(res)).toBe('access_token=');
    await api().get('/api/auth/me').expect(401);
  });

  it('rejects a still-valid token once its user is deleted', async () => {
    await api().get('/api/auth/me').set('Cookie', cookie).expect(200);

    await db.delete(users).where(eq(users.id, aliceId));

    await api().get('/api/auth/me').set('Cookie', cookie).expect(401);
  });
});
