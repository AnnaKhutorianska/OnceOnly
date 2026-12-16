import { randomBytes, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';

import {
  secretRecipients,
  secrets,
  users,
  type NewSecret,
} from '../src/db/schema.js';

process.loadEnvFile('.env');
const db = drizzle(process.env.DATABASE_URL!);

const POSTGRES_CHECK_VIOLATION = '23514';
const POSTGRES_UNIQUE_VIOLATION = '23505';
const POSTGRES_FOREIGN_KEY_VIOLATION = '23503';

const pgCode = (error: unknown): string | undefined => {
  for (let e = error; e; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
};

describe('secrets schema (e2e)', () => {
  let ownerId: string;

  const textSecret = (overrides: Partial<NewSecret> = {}): NewSecret => ({
    ownerId,
    kind: 'text',
    ciphertext: randomBytes(32),
    iv: randomBytes(12),
    authTag: randomBytes(16),
    sizeBytes: 32,
    expiresAt: new Date(Date.now() + 60_000),
    ...overrides,
  });

  const createUser = async (displayName: string) => {
    const [user] = await db
      .insert(users)
      .values({
        email: `e2e-secrets-${randomUUID().slice(0, 8)}@example.com`,
        displayName,
        passwordHash: 'hash',
        passwordSalt: 'salt',
      })
      .returning();
    return user.id;
  };

  const createSecret = async (overrides: Partial<NewSecret> = {}) => {
    const [secret] = await db
      .insert(secrets)
      .values(textSecret(overrides))
      .returning();
    return secret.id;
  };

  beforeAll(async () => {
    ownerId = await createUser('Owner');
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, ownerId));
    await db.$client.end();
  });

  it('stores and returns binary columns as Buffers, byte for byte', async () => {
    const values = textSecret();
    const [saved] = await db.insert(secrets).values(values).returning();

    expect(Buffer.isBuffer(saved.ciphertext)).toBe(true);
    expect(saved.ciphertext!.equals(values.ciphertext!)).toBe(true);
    expect(saved.iv.equals(values.iv)).toBe(true);
    expect(saved.authTag.equals(values.authTag)).toBe(true);
    expect(saved.maxAttempts).toBe(5);
    expect(saved.purgedAt).toBeNull();
  });

  it('accepts a file secret and a purged secret', async () => {
    await db.insert(secrets).values(
      textSecret({
        kind: 'file',
        fileName: 'notes.pdf',
        mimeType: 'application/pdf',
      }),
    );
    await db
      .insert(secrets)
      .values(textSecret({ ciphertext: null, purgedAt: new Date() }));
  });

  it.each([
    ['a text secret with a file name', { fileName: 'a.txt' }],
    [
      'a file secret without a file name',
      { kind: 'file', mimeType: 'text/plain' },
    ],
    ['a file secret without a MIME type', { kind: 'file', fileName: 'a.txt' }],
    ['a passphrase hash without a salt', { passphraseHash: 'hash' }],
    ['a purged secret that still has ciphertext', { purgedAt: new Date() }],
    ['missing ciphertext without purged_at', { ciphertext: null }],
    ['a negative size', { sizeBytes: -1 }],
    ['zero max attempts', { maxAttempts: 0 }],
  ] as const)('rejects %s', async (_case, overrides) => {
    const error = await db
      .insert(secrets)
      .values(textSecret(overrides as Partial<NewSecret>))
      .catch((e: unknown) => e);

    expect(pgCode(error)).toBe(POSTGRES_CHECK_VIOLATION);
  });

  it("deletes a user's secrets with the user", async () => {
    const otherId = await createUser('Other');
    await createSecret({ ownerId: otherId });

    await db.delete(users).where(eq(users.id, otherId));

    expect(
      await db.select().from(secrets).where(eq(secrets.ownerId, otherId)),
    ).toHaveLength(0);
  });

  describe('secret_recipients', () => {
    const recipientsOf = (secretId: string) =>
      db
        .select()
        .from(secretRecipients)
        .where(eq(secretRecipients.secretId, secretId));

    it('starts unread with no failed attempts', async () => {
      const secretId = await createSecret();
      const userId = await createUser('Recipient');

      const [row] = await db
        .insert(secretRecipients)
        .values({ secretId, userId })
        .returning();

      expect(row).toMatchObject({ readAt: null, failedAttempts: 0 });
      await db.delete(users).where(eq(users.id, userId));
    });

    it('rejects the same recipient twice on one secret', async () => {
      const secretId = await createSecret();
      const userId = await createUser('Recipient');
      await db.insert(secretRecipients).values({ secretId, userId });

      const error = await db
        .insert(secretRecipients)
        .values({ secretId, userId })
        .catch((e: unknown) => e);

      expect(pgCode(error)).toBe(POSTGRES_UNIQUE_VIOLATION);
      await db.delete(users).where(eq(users.id, userId));
    });

    it('rejects a recipient who is not a user', async () => {
      const error = await db
        .insert(secretRecipients)
        .values({ secretId: await createSecret(), userId: randomUUID() })
        .catch((e: unknown) => e);

      expect(pgCode(error)).toBe(POSTGRES_FOREIGN_KEY_VIOLATION);
    });

    it('rejects negative failed attempts', async () => {
      const userId = await createUser('Recipient');
      const error = await db
        .insert(secretRecipients)
        .values({ secretId: await createSecret(), userId, failedAttempts: -1 })
        .catch((e: unknown) => e);

      expect(pgCode(error)).toBe(POSTGRES_CHECK_VIOLATION);
      await db.delete(users).where(eq(users.id, userId));
    });

    it('removes recipient rows with their secret', async () => {
      const secretId = await createSecret();
      const userId = await createUser('Recipient');
      await db.insert(secretRecipients).values({ secretId, userId });

      await db.delete(secrets).where(eq(secrets.id, secretId));

      expect(await recipientsOf(secretId)).toHaveLength(0);
      await db.delete(users).where(eq(users.id, userId));
    });

    it('removes a deleted user from recipients but keeps the others', async () => {
      const secretId = await createSecret();
      const aliceId = await createUser('Alice');
      const bobId = await createUser('Bob');
      await db.insert(secretRecipients).values([
        { secretId, userId: aliceId },
        { secretId, userId: bobId },
      ]);

      await db.delete(users).where(eq(users.id, aliceId));

      expect((await recipientsOf(secretId)).map((r) => r.userId)).toEqual([
        bobId,
      ]);
      await db.delete(users).where(eq(users.id, bobId));
    });
  });
});
