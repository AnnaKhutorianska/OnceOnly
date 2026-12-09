import { z } from 'zod';

export const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string(),
  APP_URL: z.url().transform((url) => new URL(url).origin),
  JWT_SECRET: z.string(),
  JWT_EXPIRES_IN: z.string().default('15m'),
});

export type Env = z.infer<typeof envSchema>;

export const validateEnv = (raw: Record<string, unknown>): Env => {
  return envSchema.parse(raw);
};
