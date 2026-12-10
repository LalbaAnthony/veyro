import { defineEventHandler, setResponseHeader, setResponseStatus } from 'h3';
import { getDatabase } from '../db/client';
import { checkDatabase } from '../db/health';
import { ApiError, runApiHandler } from '../http/api';
import type { Database } from '../types/db';

// GET /api/health: 200 when the database answers, 503 otherwise. Used by the Docker healthcheck.
export function createHealthHandler(database: () => Database) {
  return defineEventHandler(async (event) => {
    const result = await runApiHandler(event.path, async () => {
      try {
        await checkDatabase(database());
      } catch (error) {
        throw new ApiError(503, 'unavailable', 'The database is unreachable.', { cause: error });
      }
      return { status: 'ok' } as const;
    });
    setResponseStatus(event, result.status);
    setResponseHeader(event, 'cache-control', 'no-store');
    return result.body;
  });
}

export default createHealthHandler(getDatabase);
