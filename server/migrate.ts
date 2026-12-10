import { connectDatabase } from './db/client';
import { applyMigrations } from './db/migrations';
import { log } from './log';
import { readServerEnv } from './validation/env';

// Run by app-dev and app-prod before the HTTP server starts: a failure stops the container.
const connection = connectDatabase(readServerEnv().DATABASE_URL, { max: 1 });
try {
  await applyMigrations(connection.db);
  log('info', 'Migrations applied');
} finally {
  await connection.close();
}
