import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

export type Database = PostgresJsDatabase;

export interface DatabaseConnection {
  readonly db: Database;
  // Closes the pool; pending queries finish first, within a few seconds.
  readonly close: () => Promise<void>;
}
