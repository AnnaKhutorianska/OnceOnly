import { sql } from 'drizzle-orm';
import {
  check,
  customType,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
});

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    displayName: text('display_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: text('password_salt').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Emails are stored lowercased, so the plain unique constraint is case-insensitive.
    check('users_email_lowercase', sql`${table.email} = lower(${table.email})`),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export const secretKind = pgEnum('secret_kind', ['text', 'file']);

export const secrets = pgTable(
  'secrets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: secretKind('kind').notNull(),
    // Set to NULL when the last recipient reads it or it expires; the row stays for the sender's status view.
    ciphertext: bytea('ciphertext'),
    iv: bytea('iv').notNull(),
    authTag: bytea('auth_tag').notNull(),
    fileName: text('file_name'),
    mimeType: text('mime_type'),
    sizeBytes: integer('size_bytes').notNull(),
    passphraseSalt: text('passphrase_salt'),
    passphraseHash: text('passphrase_hash'),
    maxAttempts: integer('max_attempts').notNull().default(5),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    purgedAt: timestamp('purged_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('secrets_expires_at_idx').on(table.expiresAt),
    index('secrets_owner_id_idx').on(table.ownerId),
    check(
      'secrets_file_fields',
      sql`(${table.kind} = 'file') = (${table.fileName} IS NOT NULL)
        AND (${table.kind} = 'file') = (${table.mimeType} IS NOT NULL)`,
    ),
    check(
      'secrets_passphrase_pair',
      sql`(${table.passphraseSalt} IS NULL) = (${table.passphraseHash} IS NULL)`,
    ),
    check(
      'secrets_purge_state',
      sql`(${table.ciphertext} IS NULL) = (${table.purgedAt} IS NOT NULL)`,
    ),
    check('secrets_size_bytes', sql`${table.sizeBytes} >= 0`),
    check('secrets_max_attempts', sql`${table.maxAttempts} >= 1`),
  ],
);

export type Secret = typeof secrets.$inferSelect;
export type NewSecret = typeof secrets.$inferInsert;

export const secretRecipients = pgTable(
  'secret_recipients',
  {
    secretId: uuid('secret_id')
      .notNull()
      .references(() => secrets.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    readAt: timestamp('read_at', { withTimezone: true }),
    failedAttempts: integer('failed_attempts').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.secretId, table.userId] }),
    index('secret_recipients_user_id_idx').on(table.userId),
    check(
      'secret_recipients_failed_attempts',
      sql`${table.failedAttempts} >= 0`,
    ),
  ],
);

export type SecretRecipient = typeof secretRecipients.$inferSelect;
export type NewSecretRecipient = typeof secretRecipients.$inferInsert;
