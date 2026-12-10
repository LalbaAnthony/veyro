import { migrate } from 'drizzle-orm/postgres-js/migrator';
import type { Database } from '../types/db';

// Relative to the working directory, the repository root in development and /app in the images:
// the migration bundle and the TypeScript sources live in different folders.
const MIGRATIONS_FOLDER = 'server/db/migrations';

// Forward-only migrations, applied before the HTTP server listens (docs/architecture.md).
export async function applyMigrations(db: Database): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}
