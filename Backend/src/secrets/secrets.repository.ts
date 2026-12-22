import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  notExists,
  or,
  sql,
} from 'drizzle-orm';

import type { Database } from '../db/database.module.js';
import {
  secretRecipients,
  secrets,
  users,
  type NewSecret,
} from '../db/schema.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class SecretsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async createWithRecipients(
    secret: NewSecret & { id: string },
    recipientIds: string[],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(secrets).values(secret);
      await tx
        .insert(secretRecipients)
        .values(
          recipientIds.map((userId) => ({ secretId: secret.id, userId })),
        );
    });
  }

  /** Secrets this user can still open: unread by them, not purged, not expired. */
  findInbox(userId: string, secretId?: string) {
    return this.db
      .select({
        id: secrets.id,
        kind: secrets.kind,
        fileName: secrets.fileName,
        sizeBytes: secrets.sizeBytes,
        createdAt: secrets.createdAt,
        expiresAt: secrets.expiresAt,
        hasPassphrase: isNotNull(secrets.passphraseHash).mapWith(Boolean),
        sender: {
          id: users.id,
          email: users.email,
          displayName: users.displayName,
        },
      })
      .from(secretRecipients)
      .innerJoin(secrets, eq(secrets.id, secretRecipients.secretId))
      .innerJoin(users, eq(users.id, secrets.ownerId))
      .where(
        and(
          eq(secretRecipients.userId, userId),
          secretId ? eq(secrets.id, secretId) : undefined,
          isNull(secretRecipients.readAt),
          isNull(secrets.purgedAt),
          gt(secrets.expiresAt, sql`now()`),
        ),
      )
      .orderBy(desc(secrets.createdAt));
  }

  findSentBy(ownerId: string) {
    return this.db
      .select({
        id: secrets.id,
        kind: secrets.kind,
        fileName: secrets.fileName,
        sizeBytes: secrets.sizeBytes,
        createdAt: secrets.createdAt,
        expiresAt: secrets.expiresAt,
        purgedAt: secrets.purgedAt,
        hasPassphrase: isNotNull(secrets.passphraseHash).mapWith(Boolean),
      })
      .from(secrets)
      .where(eq(secrets.ownerId, ownerId))
      .orderBy(desc(secrets.createdAt));
  }

  async findRecipientsOf(secretIds: string[]) {
    if (secretIds.length === 0) return [];
    return this.db
      .select({
        secretId: secretRecipients.secretId,
        readAt: secretRecipients.readAt,
        user: {
          id: users.id,
          email: users.email,
          displayName: users.displayName,
        },
      })
      .from(secretRecipients)
      .innerJoin(users, eq(users.id, secretRecipients.userId))
      .where(inArray(secretRecipients.secretId, secretIds))
      .orderBy(asc(users.email));
  }

  /** Purges the owner's secret; `false` if they own no such secret. Revoking twice is fine. */
  async revoke(secretId: string, ownerId: string): Promise<boolean> {
    const owned = and(eq(secrets.id, secretId), eq(secrets.ownerId, ownerId));
    const purged = await this.db
      .update(secrets)
      .set({ ciphertext: null, purgedAt: sql`now()` })
      .where(and(owned, isNull(secrets.purgedAt)))
      .returning({ id: secrets.id });
    if (purged.length === 1) return true;
    const [existing] = await this.db
      .select({ id: secrets.id })
      .from(secrets)
      .where(owned);
    return existing !== undefined;
  }

  /** Purges secrets that expired or that no recipient can still open, e.g. after the last recipient's account was deleted. */
  async purgeExpired(): Promise<number> {
    const purged = await this.db
      .update(secrets)
      .set({ ciphertext: null, purgedAt: sql`now()` })
      .where(
        and(
          isNull(secrets.purgedAt),
          or(
            lte(secrets.expiresAt, sql`now()`),
            notExists(
              this.db
                .select({ one: sql`1` })
                .from(secretRecipients)
                .where(
                  and(
                    eq(secretRecipients.secretId, secrets.id),
                    isNull(secretRecipients.readAt),
                  ),
                ),
            ),
          ),
        ),
      )
      .returning({ id: secrets.id });
    return purged.length;
  }

  async deleteExpiredBefore(cutoff: Date): Promise<number> {
    const deleted = await this.db
      .delete(secrets)
      .where(lt(secrets.expiresAt, cutoff))
      .returning({ id: secrets.id });
    return deleted.length;
  }

  revealTransaction<T>(work: (reveal: RevealTransaction) => Promise<T>) {
    return this.db.transaction((tx) => work(new RevealTransaction(tx)));
  }
}

export class RevealTransaction {
  constructor(private readonly tx: Transaction) {}

  /** Locks the secret and this user's recipient row until the transaction ends, so reveals run one at a time. */
  async lock(secretId: string, userId: string) {
    const [row] = await this.tx
      .select({ secret: secrets, recipient: secretRecipients })
      .from(secretRecipients)
      .innerJoin(secrets, eq(secrets.id, secretRecipients.secretId))
      .where(
        and(
          eq(secretRecipients.secretId, secretId),
          eq(secretRecipients.userId, userId),
        ),
      )
      .for('update');
    return row ?? null;
  }

  async markRead(secretId: string, userId: string): Promise<boolean> {
    const updated = await this.tx
      .update(secretRecipients)
      .set({ readAt: sql`now()` })
      .where(
        and(
          eq(secretRecipients.secretId, secretId),
          eq(secretRecipients.userId, userId),
          isNull(secretRecipients.readAt),
        ),
      )
      .returning({ secretId: secretRecipients.secretId });
    return updated.length === 1;
  }

  /** Counts a wrong passphrase; at the limit, burns this recipient's copy. */
  async recordFailedAttempt(
    secretId: string,
    userId: string,
    failedAttempts: number,
    lockOut: boolean,
  ): Promise<void> {
    await this.tx
      .update(secretRecipients)
      .set({ failedAttempts, ...(lockOut ? { readAt: sql`now()` } : {}) })
      .where(
        and(
          eq(secretRecipients.secretId, secretId),
          eq(secretRecipients.userId, userId),
        ),
      );
  }

  /** Deletes the ciphertext once no recipient has an unread copy left. */
  async purgeIfAllRead(secretId: string): Promise<boolean> {
    const purged = await this.tx
      .update(secrets)
      .set({ ciphertext: null, purgedAt: sql`now()` })
      .where(
        and(
          eq(secrets.id, secretId),
          isNull(secrets.purgedAt),
          notExists(
            this.tx
              .select({ one: sql`1` })
              .from(secretRecipients)
              .where(
                and(
                  eq(secretRecipients.secretId, secretId),
                  isNull(secretRecipients.readAt),
                ),
              ),
          ),
        ),
      )
      .returning({ id: secrets.id });
    return purged.length === 1;
  }
}
