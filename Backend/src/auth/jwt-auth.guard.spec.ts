import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import type { User } from '../db/schema.js';
import type { UsersRepository } from '../users/users.repository.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const jwt = new JwtService({
  secret: process.env.JWT_SECRET,
  signOptions: { expiresIn: '1m' },
});

const alice: User = {
  id: 'user-1',
  email: 'alice@example.com',
  displayName: 'Alice',
  passwordHash: 'hash',
  passwordSalt: 'salt',
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

const makeGuard = (existing: User[] = [alice]) => {
  const findById = vi.fn(
    async (id: string) => existing.find((user) => user.id === id) ?? null,
  );
  const guard = new JwtAuthGuard(jwt, {
    findById,
  } as unknown as UsersRepository);
  return { guard, findById };
};

type FakeRequest = {
  headers: Record<string, string>;
  cookies: Record<string, string>;
  user?: unknown;
};

const contextWith = ({
  cookie,
  authorization,
}: { cookie?: string; authorization?: string } = {}) => {
  const request: FakeRequest = {
    headers: authorization ? { authorization } : {},
    cookies: cookie ? { access_token: cookie } : {},
  };
  const ctx = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { ctx, request };
};

const tokenFor = (sub: string) => jwt.signAsync({ sub });

describe('JwtAuthGuard', () => {
  it('accepts the auth cookie and attaches the user without password fields', async () => {
    const { guard } = makeGuard();
    const { ctx, request } = contextWith({ cookie: await tokenFor('user-1') });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      displayName: 'Alice',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('falls back to a Bearer token', async () => {
    const { guard } = makeGuard();
    const { ctx, request } = contextWith({
      authorization: `Bearer ${await tokenFor('user-1')}`,
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toMatchObject({ id: 'user-1' });
  });

  it('prefers the cookie over the header', async () => {
    const bob: User = { ...alice, id: 'user-2', email: 'bob@example.com' };
    const { guard } = makeGuard([alice, bob]);
    const { ctx, request } = contextWith({
      cookie: await tokenFor('user-1'),
      authorization: `Bearer ${await tokenFor('user-2')}`,
    });

    await guard.canActivate(ctx);

    expect(request.user).toMatchObject({ id: 'user-1' });
  });

  it.each([
    ['no token', {}],
    ['a non-Bearer header', { authorization: 'Basic abc' }],
    ['an empty Bearer token', { authorization: 'Bearer ' }],
    ['a malformed cookie', { cookie: 'not-a-jwt' }],
  ])('rejects %s', async (_case, input) => {
    const { guard, findById } = makeGuard();

    await expect(
      guard.canActivate(contextWith(input).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(findById).not.toHaveBeenCalled();
  });

  it('rejects a token signed with another secret', async () => {
    const { guard } = makeGuard();
    const forged = await new JwtService({
      secret: 'another-secret-another-secret-12345',
    }).signAsync({ sub: 'user-1' });

    await expect(
      guard.canActivate(contextWith({ cookie: forged }).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an expired token', async () => {
    const { guard } = makeGuard();
    const expired = await jwt.signAsync({ sub: 'user-1' }, { expiresIn: -10 });

    await expect(
      guard.canActivate(contextWith({ cookie: expired }).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a valid token for a deleted user', async () => {
    const token = await tokenFor('user-1');
    const { guard } = makeGuard([]);
    const { ctx, request } = contextWith({ cookie: token });

    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(request.user).toBeUndefined();
  });

  it('lets database errors through instead of turning them into 401', async () => {
    const guard = new JwtAuthGuard(jwt, {
      findById: async () => {
        throw new Error('connection refused');
      },
    } as unknown as UsersRepository);

    await expect(
      guard.canActivate(contextWith({ cookie: await tokenFor('user-1') }).ctx),
    ).rejects.toThrow('connection refused');
  });
});
