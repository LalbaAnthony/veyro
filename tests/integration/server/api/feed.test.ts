import { createApp, createRouter, toWebHandler } from 'h3';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFeedHandler } from '../../../../server/api/feed.post';
import { connectDatabase } from '../../../../server/db/client';
import { MAX_REQUEST_BODY_BYTES } from '../../../../server/http/body';
import type { Database } from '../../../../server/types/db';
import { apiErrorSchema, feedResponseSchema } from '../../../../shared/validation/api';
import { insertArticles } from '../../support/articles';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
// Nothing listens on port 1: the connection is refused at once.
const unreachable = connectDatabase('postgres://veyro:veyro@127.0.0.1:1/veyro', { max: 1 });
const NOW = new Date('2026-12-11T00:00:00.000Z');
const SEED = 'AAAAAAAAAAAAAAAAAAAAAA';
// An article identifier that must never reach the logs.
const PRIVATE_ID = 'cHJpdmF0ZS1hcnRpY2xlaa';

afterAll(async () => {
  await connection.close();
  await unreachable.close();
});
beforeEach(() => resetTestDatabase(connection.db));
afterEach(() => {
  vi.restoreAllMocks();
});

function feedRequest(overrides: { readonly cursor?: string; readonly exclude?: readonly string[] } = {}): string {
  return JSON.stringify({
    session: { seed: SEED, asOf: null },
    cursor: null,
    preferences: { disabledSources: [], disabledLanguages: [], disabledThemes: [], excludedKeywords: ['private-keyword'] },
    exclude: [PRIVATE_ID],
    ...overrides,
  });
}

// Routed as Nitro routes server/api/feed.post.ts: the handler sees the full path.
function postFeed(body: string, database: Database = connection.db): Promise<Response> {
  const app = createApp();
  app.use(createRouter().post('/api/feed', createFeedHandler(() => database, () => NOW)));
  return toWebHandler(app)(new Request('http://localhost/api/feed', { method: 'POST', headers: { 'content-type': 'application/json' }, body }));
}

describe('POST /api/feed', () => {
  it('returns the first page of a session and its reference time (FEED-03)', async () => {
    await insertArticles(connection.db, [
      { sourceId: 'hacker-news', publishedAt: new Date('2026-12-10T20:00:00.000Z') },
      { sourceId: 'linuxfr', publishedAt: new Date('2026-12-01T20:00:00.000Z') },
    ]);

    const response = await postFeed(feedRequest());

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const page = feedResponseSchema.parse(await response.json());
    expect(page.asOf).toBe(NOW.toISOString());
    expect(page.articles.map((article) => article.sourceId)).toEqual(['hacker-news', 'linuxfr']);
    expect(page.nextCursor).toBeNull();
  });

  it('rejects a body that is not a feed request with 400 invalid_request', async () => {
    for (const body of ['', '{"session":', feedRequest({ exclude: ['not an identifier'] })]) {
      const response = await postFeed(body);

      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(apiErrorSchema.parse(await response.json()).error.code).toBe('invalid_request');
    }
  });

  it('rejects an unreadable cursor with 400 invalid_cursor', async () => {
    const response = await postFeed(feedRequest({ cursor: 'garbage' }));

    expect(response.status).toBe(400);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe('invalid_cursor');
  });

  it('rejects a body larger than 128 KiB with 413 payload_too_large', async () => {
    const response = await postFeed(' '.repeat(MAX_REQUEST_BODY_BYTES + 1));

    expect(response.status).toBe(413);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe('payload_too_large');
  });

  it('returns 503 unavailable without logging the body or the preferences (P-02)', async () => {
    const info = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await postFeed(feedRequest(), unreachable.db);

    expect(response.status).toBe(503);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe('unavailable');
    expect(info).toHaveBeenCalledOnce();
    expect(error).not.toHaveBeenCalled();
    const line = String(info.mock.calls[0]?.[0]);
    expect(line).toContain('"path":"/api/feed"');
    expect(line).not.toContain('private-keyword');
    expect(line).not.toContain(PRIVATE_ID);
    expect(line).not.toContain(SEED);
  });
});
