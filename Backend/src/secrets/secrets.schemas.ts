import { z } from 'zod';

export const TEXT_MAX_BYTES = 64 * 1024;
export const TTL_MAX_MINUTES = 7 * 24 * 60;
export const PASSPHRASE_MIN_LENGTH = 4;
export const PASSPHRASE_MAX_LENGTH = 128;
export const MAX_ATTEMPTS_LIMIT = 10;

// Multipart sends one value as a string and repeated values as an array.
const asArray = (value: unknown) => {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
};

// Forms send untouched inputs as empty strings.
const emptyAsMissing = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export const createSecretSchema = z.object({
  // Kept exactly as typed: whitespace can be part of a secret.
  text: z
    .string()
    .refine((text) => text.trim().length > 0, 'Enter the secret text')
    .refine(
      (text) => Buffer.byteLength(text, 'utf8') <= TEXT_MAX_BYTES,
      `The secret text can be at most ${TEXT_MAX_BYTES / 1024} KB`,
    )
    .optional(),
  recipientIds: z.preprocess(
    asArray,
    z
      .array(z.uuid('Each recipient must be a user id'))
      .min(1, 'Add at least one recipient'),
  ),
  ttlMinutes: z.coerce.number().int().min(1).max(TTL_MAX_MINUTES).optional(),
  passphrase: z.preprocess(
    emptyAsMissing,
    z
      .string()
      .min(
        PASSPHRASE_MIN_LENGTH,
        `The passphrase needs at least ${PASSPHRASE_MIN_LENGTH} characters`,
      )
      .max(PASSPHRASE_MAX_LENGTH)
      .optional(),
  ),
  maxAttempts: z.preprocess(
    emptyAsMissing,
    z.coerce.number().int().min(1).max(MAX_ATTEMPTS_LIMIT).optional(),
  ),
});

export type CreateSecretBody = z.infer<typeof createSecretSchema>;

// A reveal without a passphrase may have no body at all.
export const revealSecretSchema = z.preprocess(
  (body) => body ?? {},
  z.object({
    passphrase: z.string().max(PASSPHRASE_MAX_LENGTH).optional(),
  }),
);

export type RevealSecretBody = z.infer<typeof revealSecretSchema>;
