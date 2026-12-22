import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { SecretsRepository } from './secrets.repository.js';

export const PURGE_EXPIRED_JOB = 'purge-expired-secrets';
export const DELETE_OLD_JOB = 'delete-old-secrets';
export const RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class SecretsCleanupService {
  private readonly logger = new Logger(SecretsCleanupService.name);

  constructor(private readonly secrets: SecretsRepository) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: PURGE_EXPIRED_JOB })
  async purgeExpired(): Promise<number> {
    const count = await this.secrets.purgeExpired();
    if (count > 0) this.logger.log(`Purged ${count} expired secret(s)`);
    return count;
  }

  @Cron(CronExpression.EVERY_HOUR, { name: DELETE_OLD_JOB })
  async deleteOld(): Promise<number> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * DAY_MS);
    const count = await this.secrets.deleteExpiredBefore(cutoff);
    if (count > 0) this.logger.log(`Deleted ${count} old secret(s)`);
    return count;
  }
}
