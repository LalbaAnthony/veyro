import { describe, expect, it } from 'vitest';
import {
  apiErrorSchema,
  articleDtoSchema,
  decodeFeedCursor,
  encodeFeedCursor,
  feedRequestSchema,
  feedResponseSchema,
  searchQuerySchema,
} from '../../../../shared/validation/api';
import { bytesToBase64url } from '../../../../shared/text/base64url';

const ID = 'q3Xk2v8mHn1pW0aZbC4dEf';

const ARTICLE = {
  id: ID,
  url: 'https://example.org/post',
  discussionUrl: 'https://news.ycombinator.com/item?id=1',
  sourceId: 'hacker-news',
  title: 'A title',
  excerpt: null,
  publishedAt: '2026-12-09T08:00:00.000Z',
};

const FEED_REQUEST = {
  session: { seed: 'AAAAAAAAAAAAAAAAAAAAAA', asOf: null },
  cursor: null,
  preferences: { disabledSources: [], disabledLanguages: [], disabledThemes: [], excludedKeywords: [] },
  exclude: [],
};

function ids(count: number): string[] {
  return Array.from({ length: count }, (_value, index) => index.toString().padStart(22, 'A'));
}

function entries(count: number): string[] {
  return Array.from({ length: count }, (_value, index) => `entry-${index}`);
}

describe('ArticleDto (ART-01)', () => {
  it('accepts an article of the contract', () => {
    expect(articleDtoSchema.safeParse(ARTICLE).success).toBe(true);
    expect(articleDtoSchema.safeParse({ ...ARTICLE, discussionUrl: null, excerpt: 'Plain text.' }).success).toBe(true);
  });

  it.each(['javascript:alert(1)', 'data:text/html,x', 'ftp://example.org/x'])('rejects the link %j', (url) => {
    expect(articleDtoSchema.safeParse({ ...ARTICLE, url }).success).toBe(false);
    expect(articleDtoSchema.safeParse({ ...ARTICLE, discussionUrl: url }).success).toBe(false);
  });

  it('bounds the title to 300 characters and the excerpt to 500, counting an emoji as one', () => {
    expect(articleDtoSchema.safeParse({ ...ARTICLE, title: '🦀'.repeat(300) }).success).toBe(true);
    expect(articleDtoSchema.safeParse({ ...ARTICLE, title: 'a'.repeat(301) }).success).toBe(false);
    expect(articleDtoSchema.safeParse({ ...ARTICLE, title: '' }).success).toBe(false);
    expect(articleDtoSchema.safeParse({ ...ARTICLE, excerpt: '🦀'.repeat(500) }).success).toBe(true);
    expect(articleDtoSchema.safeParse({ ...ARTICLE, excerpt: 'a'.repeat(501) }).success).toBe(false);
  });

  it('rejects a malformed identifier or date', () => {
    expect(articleDtoSchema.safeParse({ ...ARTICLE, id: 'too-short' }).success).toBe(false);
    expect(articleDtoSchema.safeParse({ ...ARTICLE, publishedAt: '9 December 2026' }).success).toBe(false);
  });
});

describe('feed request (FEED-01, PREF-07)', () => {
  it('accepts the first request of a session', () => {
    expect(feedRequestSchema.safeParse(FEED_REQUEST).success).toBe(true);
  });

  it('accepts a following request with the reference time and a cursor', () => {
    const request = { ...FEED_REQUEST, session: { ...FEED_REQUEST.session, asOf: '2026-12-09T10:00:00.000Z' }, cursor: 'abc' };
    expect(feedRequestSchema.safeParse(request).success).toBe(true);
  });

  it('requires a 16-byte base64url seed', () => {
    expect(feedRequestSchema.safeParse({ ...FEED_REQUEST, session: { seed: 'short', asOf: null } }).success).toBe(false);
  });

  it('accepts 3,000 excluded articles and rejects 3,001', () => {
    expect(feedRequestSchema.safeParse({ ...FEED_REQUEST, exclude: ids(3000) }).success).toBe(true);
    expect(feedRequestSchema.safeParse({ ...FEED_REQUEST, exclude: ids(3001) }).success).toBe(false);
  });

  it.each(['disabledSources', 'disabledLanguages', 'disabledThemes'])(
    'accepts 100 entries in %s and rejects 101',
    (list) => {
      const withEntries = (count: number) => ({
        ...FEED_REQUEST,
        preferences: { ...FEED_REQUEST.preferences, [list]: entries(count) },
      });
      expect(feedRequestSchema.safeParse(withEntries(100)).success).toBe(true);
      expect(feedRequestSchema.safeParse(withEntries(101)).success).toBe(false);
    },
  );

  it('accepts 50 excluded keywords of 1 to 50 characters (PREF-05)', () => {
    const withKeywords = (excludedKeywords: string[]) => ({
      ...FEED_REQUEST,
      preferences: { ...FEED_REQUEST.preferences, excludedKeywords },
    });
    expect(feedRequestSchema.safeParse(withKeywords(entries(50))).success).toBe(true);
    expect(feedRequestSchema.safeParse(withKeywords(entries(51))).success).toBe(false);
    expect(feedRequestSchema.safeParse(withKeywords(['a', 'b'.repeat(50)])).success).toBe(true);
    expect(feedRequestSchema.safeParse(withKeywords([''])).success).toBe(false);
    expect(feedRequestSchema.safeParse(withKeywords(['b'.repeat(51)])).success).toBe(false);
  });

  it('accepts a response page', () => {
    const response = { asOf: '2026-12-09T10:00:00.000Z', articles: [{ ...ARTICLE, popularity: null }], nextCursor: null };
    expect(feedResponseSchema.safeParse(response).success).toBe(true);
  });

  it('carries a popularity level from 1 to 3, or null, on every article of a page (FEED-17)', () => {
    const page = (popularity: number | string | null | undefined) => ({ asOf: '2026-12-09T10:00:00.000Z', articles: [{ ...ARTICLE, popularity }], nextCursor: null });
    for (const level of [1, 2, 3, null]) {
      expect(feedResponseSchema.safeParse(page(level)).success).toBe(true);
    }
    for (const invalid of [0, 4, 2.5, '2', undefined]) {
      expect(feedResponseSchema.safeParse(page(invalid)).success).toBe(false);
    }
  });
});

describe('feed cursor, version 1', () => {
  it.each([
    { v: 1, phase: 1, key: -0.123456789012345, id: ID },
    { v: 1, phase: 2, publishedAt: '2026-12-01T08:00:00.000Z', id: ID },
  ] as const)('decodes what it encodes in phase $phase', (cursor) => {
    expect(decodeFeedCursor(encodeFeedCursor(cursor))).toEqual(cursor);
  });

  function encodeJson(value: string): string {
    return bytesToBase64url(new TextEncoder().encode(value));
  }

  it.each([
    ['not base64url', 'not a cursor!'],
    ['not JSON', encodeJson('{phase:1')],
    ['another version', encodeJson(JSON.stringify({ v: 2, phase: 1, key: -1, id: ID }))],
    ['an unknown phase', encodeJson(JSON.stringify({ v: 1, phase: 3, key: -1, id: ID }))],
    ['a missing identifier', encodeJson(JSON.stringify({ v: 1, phase: 2, publishedAt: '2026-12-01T08:00:00.000Z' }))],
    ['a key that is not a number', encodeJson(JSON.stringify({ v: 1, phase: 1, key: 'x', id: ID }))],
    ['invalid UTF-8', bytesToBase64url(new Uint8Array([0xff, 0xfe]))],
  ])('returns null for %s', (_label, cursor) => {
    expect(decodeFeedCursor(cursor)).toBeNull();
  });
});

describe('search query (SEARCH-02, SEARCH-04, SEARCH-06)', () => {
  it('reads the query string, with page 1 by default', () => {
    expect(searchQuerySchema.parse({ q: ' rust ', sources: 'lobsters,hacker-news', language: 'en', themes: 'dev' })).toEqual({
      q: 'rust',
      sources: ['lobsters', 'hacker-news'],
      language: 'en',
      themes: ['dev'],
      page: 1,
    });
  });

  it('bounds the query to 2 to 200 characters', () => {
    expect(searchQuerySchema.safeParse({ q: 'a' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ q: ' a ' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ q: 'ab' }).success).toBe(true);
    expect(searchQuerySchema.safeParse({ q: 'a'.repeat(200) }).success).toBe(true);
    expect(searchQuerySchema.safeParse({ q: 'a'.repeat(201) }).success).toBe(false);
  });

  it('accepts pages 1 to 25 only', () => {
    expect(searchQuerySchema.parse({ q: 'rust', page: '25' }).page).toBe(25);
    for (const page of ['0', '26', '1.5', 'x', '']) {
      expect(searchQuerySchema.safeParse({ q: 'rust', page }).success).toBe(false);
    }
  });

  it('accepts the languages fr and en only', () => {
    expect(searchQuerySchema.safeParse({ q: 'rust', language: 'de' }).success).toBe(false);
  });
});

describe('error body', () => {
  it('accepts the error codes of the contract', () => {
    expect(apiErrorSchema.safeParse({ error: { code: 'rate_limited', message: 'Too many requests' } }).success).toBe(true);
    expect(apiErrorSchema.safeParse({ error: { code: 'teapot', message: '' } }).success).toBe(false);
  });
});
