import { randomBytes } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';

import type { Env } from '../config/env.js';
import { CryptoService, type EncryptedPayload } from './crypto.service.js';

const serviceWithKey = (key: Buffer) =>
  new CryptoService({ get: () => key } as unknown as ConfigService<Env, true>);

const crypto = serviceWithKey(randomBytes(32));
const plaintext = Buffer.from('correct horse battery staple');

const flipFirstBit = (buffer: Buffer) => {
  const copy = Buffer.from(buffer);
  copy[0] ^= 1;
  return copy;
};

describe('CryptoService', () => {
  it('round-trips text and binary data', () => {
    const binary = randomBytes(4096);

    expect(crypto.decrypt(crypto.encrypt(plaintext))).toEqual(plaintext);
    expect(crypto.decrypt(crypto.encrypt(binary))).toEqual(binary);
    expect(crypto.decrypt(crypto.encrypt(Buffer.alloc(0)))).toEqual(
      Buffer.alloc(0),
    );
  });

  it('does not store the plaintext and uses a 12-byte IV and 16-byte tag', () => {
    const payload = crypto.encrypt(plaintext);

    expect(payload.ciphertext.includes(plaintext)).toBe(false);
    expect(payload.iv).toHaveLength(12);
    expect(payload.authTag).toHaveLength(16);
  });

  it('uses a new IV each time, so equal plaintexts encrypt differently', () => {
    const first = crypto.encrypt(plaintext);
    const second = crypto.encrypt(plaintext);

    expect(first.iv.equals(second.iv)).toBe(false);
    expect(first.ciphertext.equals(second.ciphertext)).toBe(false);
  });

  it.each<[string, (p: EncryptedPayload) => EncryptedPayload]>([
    ['ciphertext', (p) => ({ ...p, ciphertext: flipFirstBit(p.ciphertext) })],
    ['auth tag', (p) => ({ ...p, authTag: flipFirstBit(p.authTag) })],
    ['IV', (p) => ({ ...p, iv: flipFirstBit(p.iv) })],
  ])('throws on a tampered %s', (_part, tamper) => {
    const payload = crypto.encrypt(plaintext);

    expect(() => crypto.decrypt(tamper(payload))).toThrow();
  });

  it('throws on a truncated auth tag', () => {
    const payload = crypto.encrypt(plaintext);

    expect(() =>
      crypto.decrypt({ ...payload, authTag: payload.authTag.subarray(0, 4) }),
    ).toThrow();
  });

  it('throws with another key', () => {
    const payload = crypto.encrypt(plaintext);

    expect(() => serviceWithKey(randomBytes(32)).decrypt(payload)).toThrow();
  });

  it('binds the ciphertext to its associated data', () => {
    const secretId = Buffer.from('secret-1');
    const payload = crypto.encrypt(plaintext, secretId);

    expect(crypto.decrypt(payload, secretId)).toEqual(plaintext);
    expect(() => crypto.decrypt(payload, Buffer.from('secret-2'))).toThrow();
    expect(() => crypto.decrypt(payload)).toThrow();
  });
});
