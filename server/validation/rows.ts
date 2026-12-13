import { z } from 'zod';
import type { OlderRow, RecentRow, SearchRow } from '../types/rows';

// Rows of the raw SQL queries of the feed (server/feed/query.ts) and the search
// (server/search/query.ts). Dates are formatted by the query as ISO 8601 in UTC.

const articleRowSchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  discussion_url: z.string().min(1).nullable(),
  source_id: z.string().min(1),
  title: z.string(),
  excerpt: z.string().nullable(),
  // To the millisecond, as returned by the API.
  published_at: z.iso.datetime(),
});

const countSchema = z.number().int().nonnegative();

// Built by POPULARITY_COUNTS (server/feed/popularity.ts), null for an article without popularity.
const popularityCountsSchema = z.object({ below: countSchema, equal: countSchema, total: countSchema }).nullable();

export const recentRowSchema = articleRowSchema.extend({
  popularity_counts: popularityCountsSchema,
  key: z.number(),
});

export const olderRowSchema = articleRowSchema.extend({
  // To the microsecond, as stored: the keyset position of the cursor.
  published_position: z.iso.datetime(),
  popularity_counts: popularityCountsSchema,
});

export function readRecentRows(rows: unknown): RecentRow[] {
  return z.array(recentRowSchema).parse(rows);
}

export function readOlderRows(rows: unknown): OlderRow[] {
  return z.array(olderRowSchema).parse(rows);
}

// A search result: the article alone, already in the order of the page.
export const searchRowSchema = articleRowSchema;

export function readSearchRows(rows: unknown): SearchRow[] {
  return z.array(searchRowSchema).parse(rows);
}
