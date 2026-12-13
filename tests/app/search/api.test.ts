import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestSearchPage, SEARCH_ENDPOINT, searchUrl } from '../../../app/search/api';
import { NO_FILTERS } from '../../../app/search/engine';
import { errorResponse } from '../feed/support';
import { searchArticles, searchResponse } from './support';

function answering(response: Response): typeof fetch {
  return () => Promise.resolve(response);
}

describe('searchUrl (SEARCH-04, SEARCH-05)', () => {
  it('carries the trimmed query and the page, without filters or preferences', () => {
    expect(searchUrl('  "zero-day" -rust  ', NO_FILTERS, 1)).toBe(`${SEARCH_ENDPOINT}?q=%22zero-day%22+-rust&page=1`);
  });

  it('carries the filters that narrow the search', () => {
    expect(searchUrl('noyau', { sources: ['linuxfr', 'cert-fr'], themes: ['oss'], language: 'fr' }, 3)).toBe(
      `${SEARCH_ENDPOINT}?q=noyau&sources=linuxfr%2Ccert-fr&themes=oss&language=fr&page=3`,
    );
  });
});

describe('search API client (SEARCH-08, NFR-01)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the validated page', async () => {
    const result = await requestSearchPage(answering(searchResponse(searchArticles(0, 2), 1, true)), '/api/search?q=rust&page=1');

    expect(result).toEqual({ kind: 'page', response: { articles: searchArticles(0, 2), page: 1, hasMore: true } });
  });

  it('reports a page that does not match the contract as a server error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const invalid = new Response(JSON.stringify({ articles: [{ id: 'short' }], page: 1, hasMore: false }), { status: 200 });

    expect(await requestSearchPage(answering(invalid), '/api/search?q=rust&page=1')).toEqual({ kind: 'server-error' });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('reports a failed connection as offline (SEARCH-08)', async () => {
    const offline: typeof fetch = () => Promise.reject(new TypeError('Failed to fetch'));

    expect(await requestSearchPage(offline, '/api/search?q=rust&page=1')).toEqual({ kind: 'offline' });
  });

  it('reports the rate limit with its delay, a minute when the header is missing (NFR-01)', async () => {
    expect(await requestSearchPage(answering(errorResponse(429, 'rate_limited', { 'retry-after': '7' })), '/api/search?q=rust')).toEqual({
      kind: 'rate-limited',
      retryAfterSeconds: 7,
    });
    expect(await requestSearchPage(answering(errorResponse(429, 'rate_limited')), '/api/search?q=rust')).toEqual({
      kind: 'rate-limited',
      retryAfterSeconds: 60,
    });
  });

  it('reports any other error as a server error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(await requestSearchPage(answering(errorResponse(400, 'invalid_request')), '/api/search?q=r')).toEqual({ kind: 'server-error' });
    expect(warn).toHaveBeenCalledWith(`GET ${SEARCH_ENDPOINT} failed with 400 invalid_request.`);
  });
});
