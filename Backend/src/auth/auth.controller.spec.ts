import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { configureApp } from '../app.setup.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

const user = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('POST /api/auth/login', () => {
  let app: INestApplication;
  const login = vi.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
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
  });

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
