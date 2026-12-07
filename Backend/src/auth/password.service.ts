import {
  randomBytes,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from 'node:crypto';
import { Inject, Injectable, Optional } from '@nestjs/common';

export const PASSWORD_HASH_OPTIONS = Symbol('PASSWORD_HASH_OPTIONS');

export type PasswordHashOptions = {
  /** log2 of the scrypt cost N. 17 is the OWASP minimum (~128 MiB, ~0.3 s). */
  logN: number;
};

export type StoredPassword = {
  hash: string;
  salt: string;
};

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const BLOCK_SIZE = 8;
const PARALLELIZATION = 1;

const deriveKey = (password: string, salt: Buffer, logN: number) => {
  const cost = 2 ** logN;
  const options: ScryptOptions = {
    N: cost,
    r: BLOCK_SIZE,
    p: PARALLELIZATION,
    maxmem: 2 * 128 * cost * BLOCK_SIZE,
  };
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
};

@Injectable()
export class PasswordService {
  private readonly logN: number;
  private readonly dummy: Promise<StoredPassword>;

  constructor(
    @Optional()
    @Inject(PASSWORD_HASH_OPTIONS)
    options?: PasswordHashOptions,
  ) {
    this.logN = options?.logN ?? 17;
    this.dummy = this.hash(randomBytes(32).toString('base64'));
  }

  async hash(password: string): Promise<StoredPassword> {
    const salt = randomBytes(SALT_LENGTH);
    const key = await deriveKey(password, salt, this.logN);
    return { hash: key.toString('base64'), salt: salt.toString('base64') };
  }

  /**
   * Pass `null` when no user was found: a dummy hash is still checked, so an
   * unknown email takes as long as a wrong password and can't be told apart by timing.
   */
  async verify(
    password: string,
    stored: StoredPassword | null,
  ): Promise<boolean> {
    const { hash, salt } = stored ?? (await this.dummy);
    const expected = Buffer.from(hash, 'base64');
    const actual = await deriveKey(
      password,
      Buffer.from(salt, 'base64'),
      this.logN,
    );
    const matches =
      expected.length === actual.length && timingSafeEqual(expected, actual);
    return stored !== null && matches;
  }
}
