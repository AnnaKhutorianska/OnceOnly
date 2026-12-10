import { envSchema } from './env.js';

const base = {
  DATABASE_URL: 'postgres://localhost/test',
  APP_URL: 'http://localhost:3000',
  JWT_SECRET: 'secret',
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
