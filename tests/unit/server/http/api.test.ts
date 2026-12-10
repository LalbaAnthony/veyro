import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, runApiHandler } from '../../../../server/http/api';

afterEach(() => {
  vi.restoreAllMocks();
});

function silenceLogs() {
  return {
    info: vi.spyOn(console, 'log').mockImplementation(() => undefined),
    error: vi.spyOn(console, 'error').mockImplementation(() => undefined),
  };
}

describe('runApiHandler', () => {
  it('returns 200 with the handler result', async () => {
    expect(await runApiHandler('/api/test', () => Promise.resolve({ value: 1 }))).toEqual({ status: 200, body: { value: 1 } });
  });

  it('returns the status and code of an ApiError without logging it', async () => {
    const logs = silenceLogs();

    const result = await runApiHandler('/api/test', () => Promise.reject(new ApiError(400, 'invalid_cursor', 'Unreadable cursor.')));

    expect(result).toEqual({ status: 400, body: { error: { code: 'invalid_cursor', message: 'Unreadable cursor.' } } });
    expect(logs.info).not.toHaveBeenCalled();
    expect(logs.error).not.toHaveBeenCalled();
  });

  it('turns a 400 error of h3 into invalid_request', async () => {
    const unreadable = Object.assign(new Error('Invalid JSON body'), { statusCode: 400 });

    const result = await runApiHandler('/api/test', () => Promise.reject(unreadable));

    expect(result).toEqual({ status: 400, body: { error: { code: 'invalid_request', message: 'Invalid JSON body' } } });
  });

  it('turns an unreachable database into 503 unavailable', async () => {
    const logs = silenceLogs();
    const refused = new Error('Failed query', { cause: Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }) });

    const result = await runApiHandler('/api/test', () => Promise.reject(refused));

    expect(result).toEqual({ status: 503, body: { error: { code: 'unavailable', message: 'The database is unreachable.' } } });
    expect(logs.info).toHaveBeenCalledOnce();
  });

  it('hides the message of an unexpected error behind 500 internal_error', async () => {
    const logs = silenceLogs();

    const result = await runApiHandler('/api/test', () => Promise.reject(new Error('secret detail')));

    expect(result).toEqual({ status: 500, body: { error: { code: 'internal_error', message: 'Internal error.' } } });
    expect(logs.error).toHaveBeenCalledOnce();
  });

  it('logs a failed query without its parameters (P-02)', async () => {
    const logs = silenceLogs();
    const refused = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    const failed = new DrizzleQueryError('select 1 where $1::jsonb ? $2', ['["private-keyword"]', 'private-id'], refused);

    const result = await runApiHandler('/api/feed', () => Promise.reject(failed));

    expect(result.status).toBe(503);
    const line = String(logs.info.mock.calls[0]?.[0]);
    expect(line).toContain('Failed query: select 1 where $1::jsonb ? $2');
    expect(line).toContain('Caused by: Error: connect ECONNREFUSED');
    expect(line).not.toContain('private');
  });

  it('logs the path without the query string (P-02)', async () => {
    const logs = silenceLogs();

    await runApiHandler('/api/search?q=private', () => Promise.reject(new Error('boom')));

    const line = String(logs.error.mock.calls[0]?.[0]);
    expect(line).toContain('"path":"/api/search"');
    expect(line).not.toContain('private');
  });
});
