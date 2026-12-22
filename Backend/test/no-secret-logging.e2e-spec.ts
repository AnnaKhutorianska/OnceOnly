import type { INestApplication } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import request from 'supertest';

import type { Database } from '../src/db/database.module.js';
import { secrets } from '../src/db/schema.js';
import { createTestApp, testUsers, type TestUser } from './helpers.js';

const SECRET_TEXT = 'zebra-unicorn-4417';
const PASSPHRASE = 'quokka-passphrase-9931';
const WRONG_PASSPHRASE = 'narwhal-guess-2205';

describe('secrets never reach logs or error responses (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let cleanup: () => Promise<void>;
  let alice: TestUser;
  let bob: TestUser;
  let output = '';
  const restore: Array<() => void> = [];

  const api = () => request(app.getHttpServer());
  const create = () =>
    api()
      .post('/api/secrets')
      .set('Cookie', alice.cookie)
      .field('recipientIds[]', bob.id);

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
    const users = testUsers(app, db);
    cleanup = users.cleanup;
    alice = await users.signUp('Alice');
    bob = await users.signUp('Bob');

    for (const stream of [process.stdout, process.stderr]) {
      const write = stream.write.bind(stream);
      stream.write = ((chunk: unknown, ...rest: never[]) => {
        output += String(chunk);
        return write(chunk as string, ...rest);
      }) as typeof stream.write;
      restore.push(() => {
        stream.write = write;
      });
    }
  });

  afterAll(async () => {
    for (const undo of restore) undo();
    await cleanup();
    await app.close();
  });

  it('keeps secret text and passphrases out of logs and responses on every path', async () => {
    const responses: string[] = [];
    const keep = (res: request.Response) => {
      responses.push(JSON.stringify(res.body) + JSON.stringify(res.headers));
      return res;
    };

    keep(
      await create()
        .field('text', SECRET_TEXT)
        .field('passphrase', 'abc')
        .expect(400),
    );
    keep(await create().field('text', SECRET_TEXT.repeat(5000)).expect(400));
    const { id } = keep(
      await create()
        .field('text', SECRET_TEXT)
        .field('passphrase', PASSPHRASE)
        .expect(201),
    ).body as { id: string };
    keep(
      await api()
        .post(`/api/secrets/${id}/reveal`)
        .set('Cookie', bob.cookie)
        .send({ passphrase: WRONG_PASSPHRASE })
        .expect(403),
    );
    await db
      .update(secrets)
      .set({ ciphertext: Buffer.from('corrupted') })
      .where(eq(secrets.id, id));
    keep(
      await api()
        .post(`/api/secrets/${id}/reveal`)
        .set('Cookie', bob.cookie)
        .send({ passphrase: PASSPHRASE })
        .expect(500),
    );

    expect(output).toContain('ERROR');
    for (const value of [SECRET_TEXT, PASSPHRASE, WRONG_PASSPHRASE]) {
      expect(output).not.toContain(value);
      for (const response of responses) {
        expect(response).not.toContain(value);
      }
    }
  });
});
