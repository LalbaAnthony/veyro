import { sql } from 'drizzle-orm';
import type { TestProject } from 'vitest/node';
import { connectDatabase } from '../../../server/db/client';
import { applyMigrations } from '../../../server/db/migrations';
import { readServerEnv } from '../../../server/validation/env';
import { toTestDatabase } from './test-database';

// Creates the test database if needed and applies the migrations, once per run.
export default async function setup(project: TestProject): Promise<void> {
  const env = readServerEnv();
  if (env.NODE_ENV === 'production') {
    throw new Error('The integration tests empty their database: they refuse to run with NODE_ENV=production.');
  }
  const target = toTestDatabase(env.DATABASE_URL);

  const server = connectDatabase(env.DATABASE_URL, { max: 1 });
  try {
    const existing = await server.db.execute(sql`select 1 from pg_database where datname = ${target.name}`);
    if (existing.length === 0) {
      await server.db.execute(sql`create database ${sql.identifier(target.name)}`);
    }
  } finally {
    await server.close();
  }

  const test = connectDatabase(target.url, { max: 1 });
  try {
    await applyMigrations(test.db);
  } finally {
    await test.close();
  }
  project.provide('testDatabaseUrl', target.url);
}
