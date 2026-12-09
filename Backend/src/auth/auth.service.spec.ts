import { ConflictException } from '@nestjs/common';

import type { NewUser, User } from '../db/schema.js';
import type { UsersRepository } from '../users/users.repository.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';

const passwords = new PasswordService({ logN: 10 });

const makeService = (create: (user: NewUser) => Promise<User>) =>
  new AuthService({ create } as unknown as UsersRepository, passwords);

const body = {
  email: 'alice@example.com',
  password: 'correct horse',
  displayName: 'Alice',
};

describe('AuthService.register', () => {
  it('stores a scrypt hash, not the password, and returns the user without it', async () => {
    let saved: NewUser | undefined;
    const service = makeService(async (user) => {
      saved = user;
      return {
        ...user,
        id: 'user-1',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      } as User;
    });

    const result = await service.register(body);

    expect(saved?.passwordHash).not.toContain(body.password);
    await expect(
      passwords.verify(body.password, {
        hash: saved!.passwordHash,
        salt: saved!.passwordSalt,
      }),
    ).resolves.toBe(true);
    expect(result).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      displayName: 'Alice',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('answers 409 when the email is already taken', async () => {
    const pgError = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'users_email_unique',
    });
    const service = makeService(async () => {
      throw new Error('Failed query', { cause: pgError });
    });

    await expect(service.register(body)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rethrows other database errors', async () => {
    const service = makeService(async () => {
      throw new Error('connection refused');
    });

    await expect(service.register(body)).rejects.toThrow('connection refused');
  });
});
