import { MAX_EXCLUDED_ARTICLES } from '../../shared/validation/api';
import { bytesToBase64url } from '../../shared/text/base64url';
import type { SeenRecord } from '../types/storage';

// Constants and pure rules of the feed (docs/architecture.md, "Feed lifecycle").

// Articles per page of POST /api/feed.
export const PAGE_SIZE = 50;

// The reserve is refilled once it holds fewer articles (FEED-11)...
export const REFILL_THRESHOLD = 100;

// ...up to the capacity of 200: a page is requested only while it fits whole.
export const FILL_LIMIT = 150;

// The 72 hours before the reference time (FEED-04).
export const RECENT_WINDOW_MS = 72 * 60 * 60 * 1000;

// Continuous display, in the foreground, that makes an article seen (FEED-08).
export const SEEN_DELAY_MS = 2000;

// Without network, loading is tried again at this interval, besides the `online` event (FEED-13).
export const OFFLINE_RETRY_MS = 30_000;

// `exclude` of a feed request: the most recently seen articles of the recent window (PREF-07).
export function excludedArticleIds(seen: readonly SeenRecord[]): string[] {
  return [...seen]
    .sort((a, b) => b.seenAt - a.seenAt)
    .slice(0, MAX_EXCLUDED_ARTICLES)
    .map((record) => record.id);
}

// Seed of a new session: 16 random bytes in base64url (FEED-01).
export function randomSeed(): string {
  return bytesToBase64url(crypto.getRandomValues(new Uint8Array(16)));
}
