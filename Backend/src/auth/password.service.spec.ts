import { Test } from '@nestjs/testing';

import {
  PASSWORD_HASH_OPTIONS,
  PasswordService,
  type StoredPassword,
} from './password.service.js';

const service = new PasswordService({ logN: 10 });

describe('PasswordService', () => {
  it('verifies the right password', async () => {
    const stored = await service.hash('correct horse battery staple');

    await expect(
      service.verify('correct horse battery staple', stored),
    ).resolves.toBe(true);
  });

  it('rejects a wrong password', async () => {
    const stored = await service.hash('correct horse battery staple');

    await expect(
      service.verify('Correct horse battery staple', stored),
    ).resolves.toBe(false);
    await expect(service.verify('', stored)).resolves.toBe(false);
  });

  it('uses a different salt each time, so equal passwords get different hashes', async () => {
    const first = await service.hash('same password');
    const second = await service.hash('same password');

    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
    await expect(service.verify('same password', first)).resolves.toBe(true);
    await expect(service.verify('same password', second)).resolves.toBe(true);
  });

  it('does not verify against another password salt', async () => {
    const first = await service.hash('same password');
    const second = await service.hash('same password');
    const mixed: StoredPassword = { hash: first.hash, salt: second.salt };

    await expect(service.verify('same password', mixed)).resolves.toBe(false);
  });

  it('returns false for a missing user', async () => {
    await expect(service.verify('any password', null)).resolves.toBe(false);
  });

  it('returns false for a stored hash of the wrong length', async () => {
    const stored = await service.hash('password');
    const truncated = { ...stored, hash: stored.hash.slice(0, 20) };

    await expect(service.verify('password', truncated)).resolves.toBe(false);
  });

  it('is provided by Nest with optional cost options', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        PasswordService,
        { provide: PASSWORD_HASH_OPTIONS, useValue: { logN: 10 } },
      ],
    }).compile();
    const injected = moduleRef.get(PasswordService);

    const stored = await injected.hash('password');
    await expect(injected.verify('password', stored)).resolves.toBe(true);
  });
});
