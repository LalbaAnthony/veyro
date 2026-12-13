import type { SourceId } from '../../shared/types/catalog';

// Eligible set of a feed request (docs/architecture.md, "Eligible set").
export interface FeedFilter {
  // Reference time of the session (FEED-03).
  readonly asOf: Date;
  // Session seed of the shuffle (FEED-04).
  readonly seed: string;
  // Visible catalog sources (PREF-06, SRC-06): never empty.
  readonly sourceIds: readonly SourceId[];
  // Articles seen in the recent window.
  readonly exclude: readonly string[];
  // PostgreSQL regular expressions of the excluded keywords (PREF-05).
  readonly keywordPatterns: readonly string[];
}

// Keyset position after the last article of a page, in phase 1: shuffle key and identifier.
export interface RecentPosition {
  readonly key: number;
  readonly id: string;
}

// Popularity distribution of the source of an article, around the popularity of the article
// (docs/architecture.md, "Popularity"): its articles with a lower value, with the same value, and
// with a value at all.
export interface PopularityCounts {
  readonly below: number;
  readonly equal: number;
  readonly total: number;
}

// Keyset position in phase 2: publication date, to the microsecond, and identifier.
export interface OlderPosition {
  readonly publishedAt: string;
  readonly id: string;
}
