import type { SourceId } from '../../shared/types/catalog';
import type { Database } from './db';
import type { FeedParseResult } from './feed';

export type FeedAdapter = 'rss' | 'atom' | 'hn-algolia' | 'lobsters' | 'forem';

// Reads a response body into feed items; `now` is the time of the collection, for time filters.
export type FeedParser = (body: string, now: Date) => FeedParseResult;

// Collection details of a catalog source (docs/architecture.md, "Collection registry"). An endpoint
// that depends on the time of the collection, such as a time window, is a function.
export interface RegistryEntry {
  readonly sourceId: SourceId;
  readonly endpoint: string | ((now: Date) => string);
  readonly adapter: FeedAdapter;
  readonly minIntervalMinutes: number;
}

export interface FetchPolicy {
  readonly userAgent: string;
  readonly timeoutMs: number;
  readonly maxRedirects: number;
  readonly maxBodyBytes: number;
  // https: only in production; the tests also allow http: for their local stub.
  readonly allowedProtocols: readonly string[];
}

export interface ConditionalHeaders {
  readonly etag: string | null;
  readonly lastModified: string | null;
}

export type FetchOutcome =
  | { readonly kind: 'ok'; readonly body: string; readonly url: string; readonly etag: string | null; readonly lastModified: string | null }
  | { readonly kind: 'not_modified'; readonly etag: string | null; readonly lastModified: string | null }
  | { readonly kind: 'retry_after'; readonly status: number; readonly delayMs: number };

export type Fetcher = (url: string, conditional: ConditionalHeaders) => Promise<FetchOutcome>;

// What happened to a source during a collection, as it affects its state.
export type CollectionOutcome =
  | { readonly kind: 'success'; readonly etag: string | null; readonly lastModified: string | null }
  | { readonly kind: 'deferred'; readonly delayMs: number; readonly reason: string }
  | { readonly kind: 'failure'; readonly error: string };

export interface SourceState {
  readonly lastAttemptAt: Date | null;
  readonly lastSuccessAt: Date | null;
  readonly nextAllowedAt: Date | null;
  readonly etag: string | null;
  readonly lastModified: string | null;
  readonly consecutiveFailures: number;
  readonly lastError: string | null;
}

export type SourceStatus = 'ok' | 'not_modified' | 'deferred' | 'failed';

// The result of polling a source once, before its state is saved.
export interface CollectionAttempt {
  readonly outcome: CollectionOutcome;
  readonly status: SourceStatus;
  readonly fetched: number;
  readonly inserted: number;
}

export interface SourceReport {
  readonly sourceId: SourceId;
  readonly status: SourceStatus;
  readonly fetched: number;
  readonly inserted: number;
  readonly skipped: number;
  readonly durationMs: number;
  readonly error: string | null;
}

export interface CollectorDependencies {
  readonly db: Database;
  readonly fetch: Fetcher;
  readonly now: () => Date;
}

export interface AggregatorArgs {
  readonly once: boolean;
}
