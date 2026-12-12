import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { configureApp } from '../app.setup.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { User } from '../db/schema.js';
import { RateLimitModule } from '../rate-limit/rate-limit.module.js';
import { LOOKUP_LIMIT, UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';

const makeUser = (id: string, email: string, displayName: string): User => ({
  id,
  email,
  displayName,
  passwordHash: 'hash',
  passwordSalt: 'salt',
  createdAt: new Date('2026-01-01T00:00:00Z'),
});

const alice = makeUser('user-1', 'alice@example.com', 'Alice');
const bob = makeUser('user-2', 'bob@example.com', 'Bob');
const everyone = [alice, bob];

const jwt = new JwtService({ secret: process.env.JWT_SECRET });
const repository = {
  findById: vi.fn(
    async (id: string) => everyone.find((user) => user.id === id) ?? null,
  ),
  findByEmail: vi.fn(
    async (email: string) =>
      everyone.find((user) => user.email === email) ?? null,
  ),
};

describe('GET /api/users/lookup', () => {
  let app: INestApplication;
  let cookie: string;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [RateLimitModule],
      controllers: [UsersController],
      providers: [
        JwtAuthGuard,
        { provide: JwtService, useValue: jwt },
        { provide: UsersRepository, useValue: repository },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { appUrl: 'http://localhost:3000' });
    await app.init();
    cookie = `access_token=${await jwt.signAsync({ sub: alice.id })}`;
    repository.findByEmail.mockClear();
  });

  afterEach(async () => {
    await app.close();
  });

  const lookup = (email?: string) => {
    const req = request(app.getHttpServer())
      .get('/api/users/lookup')
      .set('Cookie', cookie);
    return email === undefined ? req : req.query({ email });
  };

  it('returns only id, email and display name for an exact match', async () => {
    const res = await lookup(' Bob@Example.com ').expect(200);

    expect(res.body).toEqual({
      id: 'user-2',
      email: 'bob@example.com',
      displayName: 'Bob',
    });
    expect(repository.findByEmail).toHaveBeenCalledWith('bob@example.com');
  });

  it('answers 404 for an unknown email', async () => {
    await lookup('carol@example.com').expect(404);
  });

  it.each([
    ['a partial email', 'bob'],
    ['a wildcard', '%@example.com'],
    ['an empty value', ''],
  ])('answers 400 for %s without querying', async (_case, email) => {
    await lookup(email).expect(400);

    expect(repository.findByEmail).not.toHaveBeenCalled();
  });

  it('answers 400 when the email is missing', async () => {
    await lookup().expect(400);
  });

  it('answers 401 when not signed in', async () => {
    await request(app.getHttpServer())
      .get('/api/users/lookup')
      .query({ email: 'bob@example.com' })
      .expect(401);
  });

  it(`allows ${LOOKUP_LIMIT} lookups a minute, then answers 429`, async () => {
    for (let i = 0; i < LOOKUP_LIMIT; i++) {
      await lookup('bob@example.com').expect(200);
    }

    await lookup('bob@example.com').expect(429);
  });
});
