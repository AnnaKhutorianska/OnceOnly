import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import type { NewUser, User } from '../db/schema.js';
import type { UsersRepository } from '../users/users.repository.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';

const passwords = new PasswordService({ logN: 10 });

const jwt = new JwtService({ secret: process.env.JWT_SECRET });

const makeService = (users: Partial<UsersRepository>) =>
  new AuthService(users as UsersRepository, passwords, jwt);

const body = {
  email: 'alice@example.com',
  password: 'correct horse',
  displayName: 'Alice',
};

describe('AuthService.register', () => {
  it('stores a scrypt hash, not the password, and returns the user without it', async () => {
    let saved: NewUser | undefined;
    const service = makeService({
      create: async (user) => {
        saved = user;
        return {
          ...user,
          id: 'user-1',
          createdAt: new Date('2026-01-01T00:00:00Z'),
        } as User;
      },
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
    const service = makeService({
      create: async () => {
        throw new Error('Failed query', { cause: pgError });
      },
    });

    await expect(service.register(body)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rethrows other database errors', async () => {
    const service = makeService({
      create: async () => {
        throw new Error('connection refused');
      },
    });

    await expect(service.register(body)).rejects.toThrow('connection refused');
  });
});

describe('AuthService.login', () => {
  const credentials = { email: 'alice@example.com', password: 'correct horse' };

  const storedUser = async (): Promise<User> => {
    const { hash, salt } = await passwords.hash(credentials.password);
    return {
      id: 'user-1',
      email: credentials.email,
      displayName: 'Alice',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
  };

  it('returns the user and a JWT for that user', async () => {
    const user = await storedUser();
    const service = makeService({ findByEmail: async () => user });

    const result = await service.login(credentials);

    expect(result.user).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      displayName: 'Alice',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    await expect(jwt.verifyAsync(result.token)).resolves.toMatchObject({
      sub: 'user-1',
    });
  });

  it('rejects a wrong password', async () => {
    const user = await storedUser();
    const service = makeService({ findByEmail: async () => user });

    await expect(
      service.login({ ...credentials, password: 'wrong horse' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unknown email with the same error, after checking a password anyway', async () => {
    const verify = vi.spyOn(passwords, 'verify');
    const service = makeService({ findByEmail: async () => null });

    const error = await service.login(credentials).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).message).toBe(
      'Invalid email or password',
    );
    expect(verify).toHaveBeenCalledWith(credentials.password, null);
    verify.mockRestore();
  });
});
