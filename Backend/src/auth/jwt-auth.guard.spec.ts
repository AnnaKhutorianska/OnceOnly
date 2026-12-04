import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { JwtAuthGuard } from './jwt-auth.guard.js';

const secret = 'test-secret-test-secret-test-secret!!';
const jwt = new JwtService({ secret, signOptions: { expiresIn: '1m' } });
const guard = new JwtAuthGuard(jwt);

const contextWith = (authorization?: string) => {
  const request: { headers: Record<string, string>; user?: unknown } = {
    headers: authorization ? { authorization } : {},
  };
  const ctx = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { ctx, request };
};

describe('JwtAuthGuard', () => {
  it('accepts a valid Bearer token and attaches the payload', async () => {
    const token = await jwt.signAsync({ sub: 'user-1' });
    const { ctx, request } = contextWith(`Bearer ${token}`);

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toMatchObject({ sub: 'user-1' });
  });

  it('rejects a missing header', async () => {
    await expect(guard.canActivate(contextWith().ctx)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a token signed with another secret', async () => {
    const forged = await new JwtService({
      secret: 'another-secret-another-secret-12345',
    }).signAsync({ sub: 'user-1' });

    await expect(
      guard.canActivate(contextWith(`Bearer ${forged}`).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
