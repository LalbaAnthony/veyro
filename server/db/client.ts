import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { Database, DatabaseConnection } from '../types/db';
import { readServerEnv } from '../validation/env';

// Seconds. The database runs on the same Docker network: a longer wait means it is down.
const CONNECT_TIMEOUT = 5;
const CLOSE_TIMEOUT = 5;

export function connectDatabase(url: string, options: { readonly max: number }): DatabaseConnection {
  const client = postgres(url, { max: options.max, connect_timeout: CONNECT_TIMEOUT });
  return {
    db: drizzle(client),
    close: () => client.end({ timeout: CLOSE_TIMEOUT }),
  };
}

let serverConnection: DatabaseConnection | undefined;

// The pool of the Nitro server, opened on first use.
export function getDatabase(): Database {
  serverConnection ??= connectDatabase(readServerEnv().DATABASE_URL, { max: 10 });
  return serverConnection.db;
}
