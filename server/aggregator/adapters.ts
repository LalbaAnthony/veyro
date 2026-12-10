import type { FeedAdapter, FeedParser } from '../types/aggregator';
import { parseAtomFeed, parseRssFeed } from '../validation/feeds';

export const ADAPTERS = {
  rss: parseRssFeed,
  atom: parseAtomFeed,
} as const satisfies Record<FeedAdapter, FeedParser>;
