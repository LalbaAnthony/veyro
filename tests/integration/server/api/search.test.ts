import { createApp, createRouter, toWebHandler } from 'h3';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSearchHandler } from '../../../../server/api/search.get';
import { connectDatabase } from '../../../../server/db/client';
import type { Database } from '../../../../server/types/db';
import { apiErrorSchema, searchResponseSchema } from '../../../../shared/validation/api';
import { insertArticles } from '../../support/articles';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
// Nothing listens on port 1: the connection is refused at once.
const unreachable = connectDatabase('postgres://veyro:veyro@127.0.0.1:1/veyro', { max: 1 });
const PUBLISHED_AT = new Date('2026-12-10T20:00:00.000Z');

afterAll(async () => {
  await connection.close();
  await unreachable.close();
});
beforeEach(() => resetTestDatabase(connection.db));
afterEach(() => {
  vi.restoreAllMocks();
});

// Routed as Nitro routes server/api/search.get.ts: the handler sees the full path.
function getSearch(queryString: string, database: Database = connection.db): Promise<Response> {
  const app = createApp();
  app.use(createRouter().get('/api/search', createSearchHandler(() => database)));
  return toWebHandler(app)(new Request(`http://localhost/api/search?${queryString}`));
}

describe('GET /api/search', () => {
  it('returns the first page of results with their filters applied (SEARCH-04, SEARCH-06)', async () => {
    await insertArticles(connection.db, [
      { sourceId: 'lobsters', title: 'Rust in the kernel', publishedAt: PUBLISHED_AT },
      { sourceId: 'linuxfr', title: 'Rust dans le noyau', publishedAt: PUBLISHED_AT },
      { sourceId: 'krebs-on-security', title: 'Rust and memory safety', publishedAt: PUBLISHED_AT },
    ]);

    const response = await getSearch('q=rust&sources=lobsters,linuxfr,krebs-on-security&themes=dev,oss&language=en');

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const page = searchResponseSchema.parse(await response.json());
    expect(page).toMatchObject({ page: 1, hasMore: false });
    expect(page.articles.map((article) => [article.sourceId, article.title, article.publishedAt])).toEqual([
      ['lobsters', 'Rust in the kernel', PUBLISHED_AT.toISOString()],
    ]);
  });

  it('ignores the preferences sent with a search (SEARCH-05)', async () => {
    await insertArticles(connection.db, [{ sourceId: 'the-verge', title: 'Crypto kernel news', publishedAt: PUBLISHED_AT }]);

    const response = await getSearch('q=kernel&disabledSources=the-verge&disabledLanguages=en&excludedKeywords=crypto');

    expect(response.status).toBe(200);
    expect(searchResponseSchema.parse(await response.json()).articles.map((article) => article.title)).toEqual(['Crypto kernel news']);
  });

  it('rejects an invalid query string with 400 invalid_request (SEARCH-06)', async () => {
    for (const queryString of ['', 'q=a', `q=${'a'.repeat(201)}`, 'q=rust&q=go', 'q=rust&page=26', 'q=rust&page=0', 'q=rust&language=de']) {
      const response = await getSearch(queryString);

      expect(response.status, queryString).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(apiErrorSchema.parse(await response.json()).error.code).toBe('invalid_request');
    }
  });

  it('returns 503 unavailable without logging the query', async () => {
    const info = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await getSearch('q=private-query', unreachable.db);

    expect(response.status).toBe(503);
    expect(apiErrorSchema.parse(await response.json()).error.code).toBe('unavailable');
    expect(info).toHaveBeenCalledOnce();
    expect(error).not.toHaveBeenCalled();
    const line = String(info.mock.calls[0]?.[0]);
    expect(line).toContain('"path":"/api/search"');
    expect(line).not.toContain('private-query');
  });
});
