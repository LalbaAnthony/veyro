import { z } from 'zod';
import { LANGUAGES } from '../catalog/languages';
import { base64urlToBytes, bytesToBase64url } from '../text/base64url';
import { characterCount } from '../text/length';
import type { FeedCursor } from '../types/api';

// Schemas of the API contract (docs/architecture.md, "API contract"), used by the handlers to read
// requests and by the client to read responses.

// A string of `min` to `max` characters, counted in code points.
function text(min: number, max: number) {
  return z
    .string()
    .refine((value) => characterCount(value) >= min, { error: `must be at least ${min} characters` })
    .refine((value) => characterCount(value) <= max, { error: `must be at most ${max} characters` });
}

// 16 bytes in base64url: article identifiers (ART-04) and session seeds (FEED-01).
const BASE64URL_16_BYTES = /^[A-Za-z0-9_-]{22}$/;

export const articleIdSchema = z.string().regex(BASE64URL_16_BYTES, { error: 'must be an article identifier' });
export const seedSchema = z.string().regex(BASE64URL_16_BYTES, { error: 'must be 16 bytes in base64url' });
export const languageSchema = z.enum(LANGUAGES);
const httpUrlSchema = z.url({ protocol: /^https?$/, error: 'must be an http or https URL' });
const timestampSchema = z.iso.datetime();

// ArticleDto (ART-01).
export const articleDtoSchema = z.object({
  id: articleIdSchema,
  url: httpUrlSchema,
  discussionUrl: httpUrlSchema.nullable(),
  sourceId: z.string().min(1),
  title: text(1, 300),
  excerpt: text(0, 500).nullable(),
  publishedAt: timestampSchema,
});

// Popularity level of an article within its source, from 1 to 3 (ART-09).
export const POPULARITY_LEVELS = [1, 2, 3] as const;
export const popularityLevelSchema = z.literal(POPULARITY_LEVELS);

// An article of the feed: an ArticleDto and its popularity level, null when it has none (FEED-17).
export const feedArticleDtoSchema = articleDtoSchema.extend({
  popularity: popularityLevelSchema.nullable(),
});

// Lists of disabled items (PREF-02 to PREF-05). Identifiers unknown to the server are ignored: the
// client may run a different catalog version during a deployment.
export const MAX_PREFERENCE_ENTRIES = 100;
export const MAX_EXCLUDED_KEYWORDS = 50;
export const MAX_KEYWORD_LENGTH = 50;

export const excludedKeywordSchema = text(1, MAX_KEYWORD_LENGTH);

export const filterPreferencesSchema = z.object({
  disabledSources: z.array(z.string()).max(MAX_PREFERENCE_ENTRIES),
  disabledLanguages: z.array(z.string()).max(MAX_PREFERENCE_ENTRIES),
  disabledThemes: z.array(z.string()).max(MAX_PREFERENCE_ENTRIES),
  excludedKeywords: z.array(excludedKeywordSchema).max(MAX_EXCLUDED_KEYWORDS),
});

// POST /api/feed. `exclude` holds the most recent seen articles of the recent window.
export const MAX_EXCLUDED_ARTICLES = 3000;

export const feedRequestSchema = z.object({
  session: z.object({
    seed: seedSchema,
    asOf: timestampSchema.nullable(),
  }),
  cursor: z.string().nullable(),
  preferences: filterPreferencesSchema,
  exclude: z.array(articleIdSchema).max(MAX_EXCLUDED_ARTICLES),
});

export const feedResponseSchema = z.object({
  asOf: timestampSchema,
  articles: z.array(feedArticleDtoSchema),
  nextCursor: z.string().nullable(),
});

// Feed cursor, version 1: keyset position in phase 1 (shuffle key) or phase 2 (publication date).
export const feedCursorSchema = z.discriminatedUnion('phase', [
  z.object({ v: z.literal(1), phase: z.literal(1), key: z.number(), id: articleIdSchema }),
  z.object({ v: z.literal(1), phase: z.literal(2), publishedAt: timestampSchema, id: articleIdSchema }),
]);

export function encodeFeedCursor(cursor: FeedCursor): string {
  return bytesToBase64url(new TextEncoder().encode(JSON.stringify(cursor)));
}

// Returns null for an unreadable cursor, which the API reports as `invalid_cursor`.
export function decodeFeedCursor(cursor: string): FeedCursor | null {
  const bytes = base64urlToBytes(cursor);
  if (bytes === null) {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return null;
    }
    throw error;
  }
  const result = feedCursorSchema.safeParse(raw);
  return result.success ? result.data : null;
}

// GET /api/search, from the query string: pages of 20 results, up to page 25 (SEARCH-06).
export const SEARCH_PAGE_SIZE = 20;
export const MAX_SEARCH_PAGE = 25;
export const MIN_SEARCH_QUERY_LENGTH = 2;
export const MAX_SEARCH_QUERY_LENGTH = 200;

const commaSeparatedSchema = z.string().transform((value) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== ''),
);

export const searchQuerySchema = z.object({
  q: z.string().trim().pipe(text(MIN_SEARCH_QUERY_LENGTH, MAX_SEARCH_QUERY_LENGTH)),
  sources: commaSeparatedSchema.optional(),
  language: languageSchema.optional(),
  themes: commaSeparatedSchema.optional(),
  page: z.coerce.number().int().min(1).max(MAX_SEARCH_PAGE).default(1),
});

export const searchResponseSchema = z.object({
  articles: z.array(articleDtoSchema),
  page: z.number().int().min(1),
  hasMore: z.boolean(),
});

// Error body of every API error response.
export const apiErrorCodeSchema = z.enum([
  'invalid_request',
  'invalid_cursor',
  'not_found',
  'method_not_allowed',
  'payload_too_large',
  'rate_limited',
  'internal_error',
  'unavailable',
]);

export const apiErrorSchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    message: z.string(),
  }),
});
