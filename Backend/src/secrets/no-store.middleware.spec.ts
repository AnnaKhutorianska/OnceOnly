import {
  Controller,
  Get,
  Module,
  NotFoundException,
  UseGuards,
  type CanActivate,
  type INestApplication,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { configureApp } from '../app.setup.js';
import { noStore } from './no-store.middleware.js';

class DenyGuard implements CanActivate {
  canActivate() {
    return false;
  }
}

@Controller('probe-secrets')
class ProbeSecretsController {
  @Get('ok')
  ok() {
    return { secret: 'value' };
  }

  @Get('missing')
  missing() {
    throw new NotFoundException();
  }

  @Get('denied')
  @UseGuards(DenyGuard)
  denied() {
    return 'never';
  }
}

@Controller('probe-other')
class ProbeOtherController {
  @Get()
  other() {
    return 'ok';
  }
}

@Module({ controllers: [ProbeSecretsController] })
class ProbeSecretsModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(noStore).forRoutes(ProbeSecretsController);
  }
}

describe('noStore middleware', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProbeSecretsModule],
      controllers: [ProbeOtherController],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, { appUrl: 'http://localhost:3000' });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ['a successful response', '/api/probe-secrets/ok', 200],
    ['an error from the handler', '/api/probe-secrets/missing', 404],
    ['a guard rejection', '/api/probe-secrets/denied', 403],
  ])('sets Cache-Control: no-store on %s', async (_case, path, status) => {
    const res = await request(app.getHttpServer()).get(path).expect(status);

    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('leaves routes outside the module alone', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/probe-other')
      .expect(200);

    expect(res.headers['cache-control']).toBeUndefined();
  });
});
