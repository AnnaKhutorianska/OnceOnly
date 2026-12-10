import { z } from 'zod';

const SECONDS_PER_UNIT = { s: 1, m: 60, h: 3600, d: 86400 } as const;

const durationInSeconds = z
  .string()
  .regex(/^[1-9]\d*[smhd]$/, 'Use a number followed by s, m, h or d, e.g. 7d')
  .transform((value) => {
    const unit = value.at(-1) as keyof typeof SECONDS_PER_UNIT;
    return Number(value.slice(0, -1)) * SECONDS_PER_UNIT[unit];
  });

export const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string(),
  APP_URL: z.url().transform((url) => new URL(url).origin),
  JWT_SECRET: z.string(),
  JWT_EXPIRES_IN: durationInSeconds.prefault('30m'),
});

export type Env = z.infer<typeof envSchema>;

export const validateEnv = (raw: Record<string, unknown>): Env => {
  return envSchema.parse(raw);
};
