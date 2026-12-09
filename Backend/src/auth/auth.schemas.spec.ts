import { registerSchema } from './auth.schemas.js';

const valid = {
  email: 'alice@example.com',
  password: 'long enough',
  displayName: 'Alice',
};

describe('registerSchema', () => {
  it('trims and lowercases the email and trims the display name', () => {
    const parsed = registerSchema.parse({
      ...valid,
      email: '  Alice@Example.COM ',
      displayName: '  Alice  ',
    });

    expect(parsed.email).toBe('alice@example.com');
    expect(parsed.displayName).toBe('Alice');
  });

  it('keeps the password exactly as typed', () => {
    expect(
      registerSchema.parse({ ...valid, password: '  Spaced Pass  ' }).password,
    ).toBe('  Spaced Pass  ');
  });

  it('strips unknown fields', () => {
    expect(
      registerSchema.parse({ ...valid, role: 'admin' }),
    ).not.toHaveProperty('role');
  });

  it.each([
    ['an invalid email', { email: 'not-an-email' }],
    ['a short password', { password: 'short' }],
    ['a password over 128 characters', { password: 'x'.repeat(129) }],
    ['a blank display name', { displayName: '   ' }],
    ['a display name over 50 characters', { displayName: 'x'.repeat(51) }],
    ['a missing field', { email: undefined }],
  ])('rejects %s', (_case, override) => {
    expect(registerSchema.safeParse({ ...valid, ...override }).success).toBe(
      false,
    );
  });
});
