import { z } from 'zod';

const SECONDS_PER_UNIT = { s: 1, m: 60, h: 3600, d: 86400 } as const;

const durationInSeconds = z
  .string()
  .regex(/^[1-9]\d*[smhd]$/, 'Use a number followed by s, m, h or d, e.g. 7d')
  .transform((value) => {
    const unit = value.at(-1) as keyof typeof SECONDS_PER_UNIT;
    return Number(value.slice(0, -1)) * SECONDS_PER_UNIT[unit];
  });

const MINUTES_PER_WEEK = 7 * 24 * 60;

const boundedInt = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max);

const encryptionKey = z
  .string()
  .regex(/^[0-9a-fA-F]{64}$/, 'Must be 32 bytes as 64 hex characters')
  .transform((hex) => Buffer.from(hex, 'hex'));

export const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string(),
  APP_URL: z.url().transform((url) => new URL(url).origin),
  JWT_SECRET: z.string(),
  JWT_EXPIRES_IN: durationInSeconds.prefault('30m'),
  MASTER_ENCRYPTION_KEY: encryptionKey,
  MAX_FILE_SIZE_MB: boundedInt(1, 100).default(10),
  MAX_RECIPIENTS: boundedInt(1, 100).default(10),
  DEFAULT_TTL_MINUTES: boundedInt(1, MINUTES_PER_WEEK).default(24 * 60),
});

export type Env = z.infer<typeof envSchema>;

export const validateEnv = (raw: Record<string, unknown>): Env => {
  return envSchema.parse(raw);
};
