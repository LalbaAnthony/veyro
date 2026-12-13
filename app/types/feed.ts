import type { ComputedRef } from 'vue';
import type { ArticleDto, FeedArticleDto, FeedResponse, FilterPreferences, PopularityLevel } from '../../shared/types/api';
import type { BandField } from './article';
import type { VeyroDatabase } from './storage';

// Outcome of a POST /api/feed request, as the feed engine handles it.
export type FeedPageResult =
  | { readonly kind: 'page'; readonly response: FeedResponse }
  // No answer: the network is down (FEED-13).
  | { readonly kind: 'offline' }
  // 429, with the delay of its Retry-After header (NFR-01).
  | { readonly kind: 'rate-limited'; readonly retryAfterSeconds: number }
  // 400 `invalid_cursor`: the client starts a new session.
  | { readonly kind: 'invalid-cursor' }
  // Any other status, or a body that does not match the contract (FEED-16).
  | { readonly kind: 'server-error' };

// Loading of the feed: what happened to the last request.
export type FeedLoadState = 'idle' | 'loading' | 'offline' | 'error' | 'rate-limited';

// What the feed shows past its last article (FEED-12 to FEED-16, NFR-01).
export type FeedTail = 'loading' | 'end' | 'offline' | 'error' | 'rate-limited' | 'no-source';

// A move of the feed: back one article, none, forward one article.
export type FeedStep = -1 | 0 | 1;

// The fields of a WheelEvent that decide a move (FEED-10).
export interface WheelSample {
  readonly deltaY: number;
  readonly deltaMode: number;
  readonly timeStamp: number;
}

export interface CoverBandProps {
  // One field per theme of the source; none on a state cover, whose band is neutral.
  readonly fields: readonly BandField[];
  // The source name, in the first field; null on a state cover.
  readonly source: string | null;
}

export interface FeedCoverProps {
  readonly canPrevious: boolean;
  readonly canNext: boolean;
}

export interface ArticleCoverProps extends FeedCoverProps {
  readonly article: FeedArticleDto;
  readonly favorite: boolean;
  // Time of the clock the relative date is measured against, in milliseconds since the epoch.
  readonly now: number;
}

export interface PopularityGaugeProps {
  readonly level: PopularityLevel;
}

export interface StateCoverProps extends FeedCoverProps {
  readonly state: FeedTail;
  // Seconds left before the next request, while the rate limit lasts (NFR-01).
  readonly seconds: number | null;
}

export interface FeedPagerProps {
  // The covers: the articles of the session, then null for the state that follows them.
  readonly items: readonly (FeedArticleDto | null)[];
  readonly index: number;
}

// Timers of the engine: setTimeout in the browser, a manual clock in the tests.
export interface FeedScheduler {
  readonly setTimeout: (callback: () => void, delayMs: number) => number;
  readonly clearTimeout: (handle: number) => void;
}

// Everything the engine reads from the browser.
export interface FeedEnvironment {
  readonly fetch: typeof fetch;
  readonly openDatabase: () => Promise<VeyroDatabase>;
  readonly preferences: ComputedRef<FilterPreferences>;
  readonly now: () => number;
  // 16 random bytes in base64url (FEED-01).
  readonly randomSeed: () => string;
  readonly scheduler: FeedScheduler;
  // Registers a callback for the return of the network; returns its removal.
  readonly onOnline: (callback: () => void) => () => void;
  // Whether the app is in the foreground (FEED-08).
  readonly isVisible: () => boolean;
  readonly onVisibilityChange: (callback: () => void) => () => void;
}

export interface FeedEngine {
  // The articles of the session in this document: those already displayed, then the reserve.
  readonly articles: ComputedRef<readonly FeedArticleDto[]>;
  // Position of the current article; equal to the number of articles past the last one.
  readonly index: ComputedRef<number>;
  readonly current: ComputedRef<FeedArticleDto | null>;
  // The state shown in place of an article past the last one; null while an article is current.
  readonly tail: ComputedRef<FeedTail | null>;
  // The state past the last article, whichever article is current: the feed screen shows it as the
  // cover that follows the last one.
  readonly endState: ComputedRef<FeedTail>;
  readonly loadState: ComputedRef<FeedLoadState>;
  // Time when the rate limit ends, in milliseconds since the epoch (NFR-01).
  readonly rateLimitedUntil: ComputedRef<number | null>;
  // The preferences leave no source visible (FEED-14).
  readonly noVisibleSource: ComputedRef<boolean>;
  // Cold start: a new session when the network answers, the stored reserve otherwise (FEED-01, FEED-02).
  readonly start: () => Promise<void>;
  readonly next: () => void;
  readonly previous: () => void;
  // Refresh of the end screen: a new session (FEED-12).
  readonly refresh: () => Promise<void>;
  // Retry of the error state (FEED-16).
  readonly retry: () => Promise<void>;
  // An article seen here or on another screen (FEED-08, ART-06).
  readonly markSeen: (article: ArticleDto) => Promise<void>;
  // The feed page is displayed: the current article can become seen (FEED-08).
  readonly activate: () => void;
  readonly deactivate: () => void;
  // Resolves once the background work (loading, storage) is done.
  readonly idle: () => Promise<void>;
  readonly dispose: () => void;
}
