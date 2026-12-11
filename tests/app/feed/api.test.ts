import { afterEach, describe, expect, it, vi } from 'vitest';
import { FEED_ENDPOINT, requestFeedPage } from '../../../app/feed/api';
import { defaultPreferences } from '../../../app/storage/preferences';
import type { FeedRequest } from '../../../shared/types/api';
import { errorResponse, pageResponse, TEST_AS_OF, testArticles, testSeed } from './support';

const REQUEST: FeedRequest = {
  session: { seed: testSeed(1), asOf: null },
  cursor: null,
  preferences: defaultPreferences(),
  exclude: [],
};

function answering(response: Response): typeof fetch {
  return () => Promise.resolve(response);
}

describe('feed API client (FEED-13, FEED-16, NFR-01)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts the request as JSON and returns the validated page (FEED-11)', async () => {
    const fetchSpy = vi.fn(answering(pageResponse(testArticles(0, 2), 'cursor-1')));

    const result = await requestFeedPage(fetchSpy, REQUEST);

    expect(result).toEqual({ kind: 'page', response: { asOf: TEST_AS_OF, articles: testArticles(0, 2), nextCursor: 'cursor-1' } });
    expect(fetchSpy).toHaveBeenCalledWith(FEED_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(REQUEST),
    });
  });

  it('reports a page that does not match the contract as a server error (FEED-16)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const invalid = new Response(JSON.stringify({ asOf: TEST_AS_OF, articles: [{ id: 'short' }], nextCursor: null }), { status: 200 });

    expect(await requestFeedPage(answering(invalid), REQUEST)).toEqual({ kind: 'server-error' });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('reports a failed connection as offline (FEED-13)', async () => {
    const offline: typeof fetch = () => Promise.reject(new TypeError('Failed to fetch'));

    expect(await requestFeedPage(offline, REQUEST)).toEqual({ kind: 'offline' });
  });

  it('rethrows an error that is not a failed connection (FEED-16)', async () => {
    const broken: typeof fetch = () => Promise.reject(new RangeError('Broken'));

    await expect(requestFeedPage(broken, REQUEST)).rejects.toThrow(RangeError);
  });

  it('reads the delay of Retry-After, a minute when it is missing (NFR-01)', async () => {
    expect(await requestFeedPage(answering(errorResponse(429, 'rate_limited', { 'retry-after': '12' })), REQUEST)).toEqual({
      kind: 'rate-limited',
      retryAfterSeconds: 12,
    });
    expect(await requestFeedPage(answering(errorResponse(429, 'rate_limited')), REQUEST)).toEqual({
      kind: 'rate-limited',
      retryAfterSeconds: 60,
    });
    expect(await requestFeedPage(answering(errorResponse(429, 'rate_limited', { 'retry-after': 'soon' })), REQUEST)).toEqual({
      kind: 'rate-limited',
      retryAfterSeconds: 60,
    });
  });

  it('tells an unreadable cursor from the other errors (FEED-01, FEED-16)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(await requestFeedPage(answering(errorResponse(400, 'invalid_cursor')), REQUEST)).toEqual({ kind: 'invalid-cursor' });
    expect(await requestFeedPage(answering(errorResponse(400, 'invalid_request')), REQUEST)).toEqual({ kind: 'server-error' });
    expect(await requestFeedPage(answering(errorResponse(503, 'unavailable')), REQUEST)).toEqual({ kind: 'server-error' });
    expect(await requestFeedPage(answering(new Response('<html>Bad gateway</html>', { status: 502 })), REQUEST)).toEqual({
      kind: 'server-error',
    });
  });
});
