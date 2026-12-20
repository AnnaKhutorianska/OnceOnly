import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { inArray } from 'drizzle-orm';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { Database } from '../src/db/database.module.js';
import { users } from '../src/db/schema.js';

export const TEST_PASSWORD = 'correct horse';

export type TestUser = { id: string; email: string; cookie: string };

export const createTestApp = async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app, { appUrl: 'http://localhost:3000' });
  await app.init();
  return { app, db: app.get<Database>(getDrizzleToken()) };
};

export const authCookieFrom = (res: request.Response) => {
  const cookies = res.headers['set-cookie'] as unknown as string[] | undefined;
  return cookies
    ?.find((cookie) => cookie.startsWith('access_token='))
    ?.split(';')[0];
};

/** Registers and signs in users with unique e2e emails; `cleanup` deletes them and everything they own. */
export const testUsers = (app: INestApplication, db: Database) => {
  const run = randomUUID().slice(0, 8);
  const emails: string[] = [];

  const signUp = async (name: string): Promise<TestUser> => {
    const email = `e2e-${name.toLowerCase()}-${run}@example.com`;
    emails.push(email);
    const api = request(app.getHttpServer());
    const registered = await api
      .post('/api/auth/register')
      .send({ email, password: TEST_PASSWORD, displayName: name })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: TEST_PASSWORD })
      .expect(200);
    return { id: registered.body.id, email, cookie: authCookieFrom(login)! };
  };

  const cleanup = async () => {
    if (emails.length > 0) {
      await db.delete(users).where(inArray(users.email, emails));
    }
  };

  return { signUp, cleanup };
};
