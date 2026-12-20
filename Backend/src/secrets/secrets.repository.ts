import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';

import type { Database } from '../db/database.module.js';
import { secretRecipients, secrets, type NewSecret } from '../db/schema.js';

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
}
