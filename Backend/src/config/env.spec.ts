import { envSchema } from './env.js';

const base = {
  DATABASE_URL: 'postgres://localhost/test',
  APP_URL: 'http://localhost:3000',
  JWT_SECRET: 'secret',
  MASTER_ENCRYPTION_KEY: 'ab'.repeat(32),
};

describe('envSchema JWT_EXPIRES_IN', () => {
  it.each([
    ['90s', 90],
    ['15m', 900],
    ['12h', 43_200],
    ['7d', 604_800],
  ])('parses %s into %i seconds', (value, seconds) => {
    expect(
      envSchema.parse({ ...base, JWT_EXPIRES_IN: value }).JWT_EXPIRES_IN,
    ).toBe(seconds);
  });

  it('defaults to 30 minutes', () => {
    expect(envSchema.parse(base).JWT_EXPIRES_IN).toBe(1800);
  });

  it.each(['7', '0d', '1w', '1.5h', ' 7d'])('rejects %j', (value) => {
    expect(
      envSchema.safeParse({ ...base, JWT_EXPIRES_IN: value }).success,
    ).toBe(false);
  });
});

describe('envSchema MASTER_ENCRYPTION_KEY', () => {
  it('turns 64 hex characters into a 32-byte key', () => {
    const key = envSchema.parse(base).MASTER_ENCRYPTION_KEY;

    expect(key).toBeInstanceOf(Buffer);
    expect(key).toHaveLength(32);
    expect(key[0]).toBe(0xab);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['too short (31 bytes)', 'ab'.repeat(31)],
    ['too long (33 bytes)', 'ab'.repeat(33)],
    ['not hex', 'zz'.repeat(32)],
    ['base64 instead of hex', Buffer.alloc(32).toString('base64')],
  ])('rejects a key that is %s', (_case, value) => {
    expect(
      envSchema.safeParse({ ...base, MASTER_ENCRYPTION_KEY: value }).success,
    ).toBe(false);
  });

  it('does not echo the key in the error', () => {
    const secret = 'cd'.repeat(31);
    const result = envSchema.safeParse({
      ...base,
      MASTER_ENCRYPTION_KEY: secret,
    });

    expect(JSON.stringify(result.error)).not.toContain(secret);
  });
});

describe('envSchema secret limits', () => {
  it('uses defaults: 10 MB files, 10 recipients, 24 hour TTL', () => {
    expect(envSchema.parse(base)).toMatchObject({
      MAX_FILE_SIZE_MB: 10,
      MAX_RECIPIENTS: 10,
      DEFAULT_TTL_MINUTES: 1440,
    });
  });

  it('reads numbers from strings', () => {
    expect(
      envSchema.parse({
        ...base,
        MAX_FILE_SIZE_MB: '25',
        MAX_RECIPIENTS: '3',
        DEFAULT_TTL_MINUTES: '60',
      }),
    ).toMatchObject({
      MAX_FILE_SIZE_MB: 25,
      MAX_RECIPIENTS: 3,
      DEFAULT_TTL_MINUTES: 60,
    });
  });

  it.each([
    ['MAX_FILE_SIZE_MB', '0'],
    ['MAX_FILE_SIZE_MB', '101'],
    ['MAX_FILE_SIZE_MB', '1.5'],
    ['MAX_RECIPIENTS', '0'],
    ['MAX_RECIPIENTS', 'ten'],
    ['DEFAULT_TTL_MINUTES', '0'],
    ['DEFAULT_TTL_MINUTES', '10081'],
  ])('rejects %s=%s', (name, value) => {
    expect(envSchema.safeParse({ ...base, [name]: value }).success).toBe(false);
  });
});
