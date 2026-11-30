/**
 * Applies pending Drizzle migrations from ./drizzle using only runtime deps,
 * so it works inside the production Docker image (drizzle-kit is a dev dep).
 * Run: node dist/db/migrate.js
 */
import { existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

if (!existsSync('drizzle/meta/_journal.json')) {
  console.log('No migrations to apply');
  process.exit(0);
}

const db = drizzle(url);
try {
  await migrate(db, { migrationsFolder: 'drizzle' });
  console.log('Migrations applied');
} finally {
  await db.$client.end();
}
