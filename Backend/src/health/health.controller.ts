import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';

import type { Database } from '../db/database.module.js';

@Controller('health')
export class HealthController {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** GET /api/health — liveness + database connectivity. */
  @Get()
  async check() {
    try {
      await this.db.execute(sql`select 1`);
      return { status: 'ok', db: 'up' };
    } catch {
      throw new ServiceUnavailableException({ status: 'error', db: 'down' });
    }
  }
}
