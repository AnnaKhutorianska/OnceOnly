import {
  Controller,
  Get,
  Header,
  Req,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import request from 'supertest';

import { configureApp } from './app.setup.js';

const APP_URL = 'http://localhost:3000';

@Controller('probe')
class ProbeController {
  @Get('cookies')
  cookies(@Req() req: Request) {
    return req.cookies;
  }

  @Get('file')
  @Header('Content-Disposition', 'attachment; filename="a.txt"')
  file() {
    return 'file';
  }
}

describe('configureApp', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { appUrl: APP_URL });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows a credentialed preflight from APP_URL', async () => {
    const res = await request(app.getHttpServer())
      .options('/api/probe/cookies')
      .set('Origin', APP_URL)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(APP_URL);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('does not allow other origins', async () => {
    const res = await request(app.getHttpServer())
      .options('/api/probe/cookies')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('exposes Content-Disposition to APP_URL', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/probe/file')
      .set('Origin', APP_URL);

    expect(res.headers['access-control-expose-headers']).toBe(
      'Content-Disposition',
    );
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="a.txt"',
    );
  });

  it('parses cookies onto the request', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/probe/cookies')
      .set('Cookie', 'access_token=abc; theme=dark');

    expect(res.body).toEqual({ access_token: 'abc', theme: 'dark' });
  });

  it('serves routes under the /api prefix', async () => {
    await request(app.getHttpServer()).get('/probe/cookies').expect(404);
  });
});
