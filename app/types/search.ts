import type { ComputedRef } from 'vue';
import type { ArticleDto, SearchResponse } from '../../shared/types/api';
import type { Language, SourceId, ThemeId } from '../../shared/types/catalog';
import type { FeedScheduler } from './feed';

// The optional filters of a search (SEARCH-04): empty lists and a null language filter nothing.
export interface SearchFilters {
  readonly sources: readonly SourceId[];
  readonly themes: readonly ThemeId[];
  readonly language: Language | null;
}

// What a search sends: the trimmed query and the filters.
export interface SearchRequest {
  readonly query: string;
  readonly filters: SearchFilters;
}

// Outcome of a GET /api/search request.
export type SearchPageResult =
  | { readonly kind: 'page'; readonly response: SearchResponse }
  // No answer: the network is down (SEARCH-08).
  | { readonly kind: 'offline' }
  // 429, with the delay of its Retry-After header (NFR-01).
  | { readonly kind: 'rate-limited'; readonly retryAfterSeconds: number }
  // Any other status, or a body that does not match the contract.
  | { readonly kind: 'server-error' };

// What the results area shows. `idle`: no query yet, the syntax help; `too-short`: a query of fewer
// than 2 characters was submitted; `searching`: the first page of a new search is on its way, the
// previous results staying meanwhile; `results`; `empty`: no result (SEARCH-07); `offline`:
// connection required (SEARCH-08); `error`: the server failed, Retry; `rate-limited`: retried after
// the delay (NFR-01).
export type SearchStatus = 'idle' | 'too-short' | 'searching' | 'results' | 'empty' | 'offline' | 'error' | 'rate-limited';

// Loading of the next page, while results are shown.
export type SearchMoreState = 'idle' | 'loading' | 'offline' | 'error' | 'rate-limited';

// Everything the search engine reads from the browser.
export interface SearchEnvironment {
  readonly fetch: typeof fetch;
  readonly now: () => number;
  readonly scheduler: FeedScheduler;
  readonly isOnline: () => boolean;
  // Registers a callback for the return of the network; returns its removal.
  readonly onOnline: (callback: () => void) => () => void;
}

export interface SearchEngine {
  // The text of the search field.
  readonly query: ComputedRef<string>;
  readonly filters: ComputedRef<SearchFilters>;
  readonly results: ComputedRef<readonly ArticleDto[]>;
  readonly status: ComputedRef<SearchStatus>;
  readonly more: ComputedRef<SearchMoreState>;
  // Grows each time a new search replaces the results: the list goes back to its top.
  readonly generation: ComputedRef<number>;
  // The 500 results of page 25 are shown, and others may exist (SEARCH-06).
  readonly capped: ComputedRef<boolean>;
  // Whether filters narrow the search: the no-result message suggests removing them.
  readonly filtered: ComputedRef<boolean>;
  // Time when the rate limit ends, in milliseconds since the epoch (NFR-01).
  readonly rateLimitedUntil: ComputedRef<number | null>;
  // A keystroke: the query is sent 300 ms after the last one (SEARCH-06).
  readonly setQuery: (text: string) => void;
  // Enter or the search key: the query is sent at once.
  readonly submit: () => void;
  readonly setFilters: (filters: SearchFilters) => void;
  // The end of the list comes near: the next page, if any.
  readonly loadMore: () => void;
  // Retry of the error state, or of a failed next page.
  readonly retry: () => void;
  // Resolves once the requests in flight are answered.
  readonly idle: () => Promise<void>;
  readonly dispose: () => void;
}

export interface SearchBarProps {
  readonly query: string;
  // The number of filter values chosen, shown on the Filters button.
  readonly filterCount: number;
}

export interface FiltersSheetProps {
  readonly open: boolean;
  readonly filters: SearchFilters;
}
