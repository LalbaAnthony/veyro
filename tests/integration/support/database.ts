import { sql } from 'drizzle-orm';
import { inject } from 'vitest';
import { connectDatabase } from '../../../server/db/client';
import type { Database, DatabaseConnection } from '../../../server/types/db';
import { isTestDatabaseUrl } from './test-database';

export function connectTestDatabase(): DatabaseConnection {
  const url = inject('testDatabaseUrl');
  if (!isTestDatabaseUrl(url)) {
    throw new Error('The integration tests only run against a database whose name ends with _test.');
  }
  return connectDatabase(url, { max: 2 });
}

export async function resetTestDatabase(db: Database): Promise<void> {
  await db.execute(sql`truncate articles, source_states`);
}
