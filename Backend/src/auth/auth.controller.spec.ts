import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { configureApp } from '../app.setup.js';
import type { User } from '../db/schema.js';
import { UsersRepository } from '../users/users.repository.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const user = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const storedUser: User = {
  ...user,
  passwordHash: 'hash',
  passwordSalt: 'salt',
  createdAt: new Date(user.createdAt),
};

const jwt = new JwtService({ secret: process.env.JWT_SECRET });
const login = vi.fn();
const findById = vi.fn();
let app: INestApplication;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [
      JwtAuthGuard,
      { provide: JwtService, useValue: jwt },
      { provide: UsersRepository, useValue: { findById } },
      { provide: AuthService, useValue: { login } },
      { provide: ConfigService, useValue: { get: () => 1800 } },
    ],
  }).compile();
  app = moduleRef.createNestApplication();
  configureApp(app, { appUrl: 'http://localhost:3000' });
  await app.init();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  login.mockReset();
  findById.mockReset();
});

describe('POST /api/auth/login', () => {
  it('returns the user and sets an httpOnly auth cookie that lives as long as the JWT', async () => {
    login.mockResolvedValue({ user, token: 'signed.jwt.token' });

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: ' Alice@Example.com ', password: 'correct horse' })
      .expect(200);

    expect(res.body).toEqual(user);
    expect(login).toHaveBeenCalledWith({
      email: 'alice@example.com',
      password: 'correct horse',
    });
    const [cookie] = res.headers['set-cookie'] as unknown as string[];
    expect(cookie).toMatch(/^access_token=signed\.jwt\.token;/);
    expect(cookie).toContain('Max-Age=1800');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('answers 401 without a cookie when the credentials are wrong', async () => {
    login.mockRejectedValue(
      new UnauthorizedException('Invalid email or password'),
    );

    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong horse' })
      .expect(401);

    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('answers 400 for a malformed body without calling the service', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' })
      .expect(400);

    expect(login).not.toHaveBeenCalled();
  });
});

describe('GET /api/auth/me', () => {
  it('returns the signed-in user from the auth cookie', async () => {
    findById.mockResolvedValue(storedUser);
    const token = await jwt.signAsync({ sub: 'user-1' });

    const res = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', `access_token=${token}`)
      .expect(200);

    expect(res.body).toEqual(user);
    expect(findById).toHaveBeenCalledWith('user-1');
  });

  it('answers 401 without a cookie', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('expires the auth cookie with the same path and flags it was set with', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .expect(204);

    const [cookie] = res.headers['set-cookie'] as unknown as string[];
    expect(cookie).toMatch(/^access_token=;/);
    expect(cookie).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('works without being signed in', async () => {
    await request(app.getHttpServer()).post('/api/auth/logout').expect(204);
  });
});
