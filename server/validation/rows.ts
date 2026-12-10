import { z } from 'zod';
import type { OlderRow, RecentRow } from '../types/rows';

// Rows of the raw SQL queries of the feed (server/feed/query.ts). Dates are formatted by the query
// as ISO 8601 in UTC.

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

export const recentRowSchema = articleRowSchema.extend({
  key: z.number(),
});

export const olderRowSchema = articleRowSchema.extend({
  // To the microsecond, as stored: the keyset position of the cursor.
  published_position: z.iso.datetime(),
});

export function readRecentRows(rows: unknown): RecentRow[] {
  return z.array(recentRowSchema).parse(rows);
}

export function readOlderRows(rows: unknown): OlderRow[] {
  return z.array(olderRowSchema).parse(rows);
}
