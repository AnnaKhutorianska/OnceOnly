import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Throttle } from '@nestjs/throttler';
import request from 'supertest';

import { configureApp } from '../app.setup.js';
import { DEFAULT_LIMIT, RateLimitModule } from './rate-limit.module.js';

@Controller('probe')
class ProbeController {
  @Get()
  probe() {
    return 'ok';
  }

  @Get('strict')
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  strict() {
    return 'ok';
  }
}

describe('RateLimitModule', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [RateLimitModule],
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { appUrl: 'http://localhost:3000' });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('allows the default limit, then answers 429 with Retry-After', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < DEFAULT_LIMIT; i++) {
      await request(server).get('/api/probe').expect(200);
    }

    const res = await request(server).get('/api/probe').expect(429);

    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('lets a route set a stricter limit', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/probe/strict').expect(200);
    await request(server).get('/api/probe/strict').expect(200);

    await request(server).get('/api/probe/strict').expect(429);
    await request(server).get('/api/probe').expect(200);
  });
});
