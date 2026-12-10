import { createApp, toWebHandler } from 'h3';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createHealthHandler } from '../../../../server/api/health.get';
import { connectDatabase } from '../../../../server/db/client';
import type { Database } from '../../../../server/types/db';
import { apiErrorSchema } from '../../../../shared/validation/api';
import { connectTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
// Nothing listens on port 1: the connection is refused at once.
const unreachable = connectDatabase('postgres://veyro:veyro@127.0.0.1:1/veyro', { max: 1 });
const healthSchema = z.object({ status: z.literal('ok') });

afterAll(async () => {
  await connection.close();
  await unreachable.close();
});
afterEach(() => {
  vi.restoreAllMocks();
});

function requestHealth(database: Database): Promise<Response> {
  const app = createApp();
  app.use('/api/health', createHealthHandler(() => database));
  return toWebHandler(app)(new Request('http://localhost/api/health'));
}

describe('GET /api/health', () => {
  it('returns 200 when the database answers', async () => {
    const response = await requestHealth(connection.db);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(healthSchema.parse(await response.json())).toEqual({ status: 'ok' });
  });

  it('returns 503 with the JSON error format when the database is down', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    const response = await requestHealth(unreachable.db);

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(apiErrorSchema.parse(await response.json())).toEqual({
      error: { code: 'unavailable', message: 'The database is unreachable.' },
    });
    expect(log).toHaveBeenCalledOnce();
  });
});
