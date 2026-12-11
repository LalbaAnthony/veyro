import { computed, shallowRef } from 'vue';
import { characterCount } from '../../shared/text/length';
import type { ArticleDto } from '../../shared/types/api';
import {
  MAX_SEARCH_PAGE,
  MAX_SEARCH_QUERY_LENGTH,
  MIN_SEARCH_QUERY_LENGTH,
  SEARCH_PAGE_SIZE,
} from '../../shared/validation/api';
import type {
  SearchEngine,
  SearchEnvironment,
  SearchFilters,
  SearchMoreState,
  SearchPageResult,
  SearchRequest,
  SearchStatus,
} from '../types/search';
import { requestSearchPage, searchUrl } from './api';

// The search of the Search page (SEARCH-01 to SEARCH-08, docs/architecture.md "GET /api/search"):
// the query and its filters, the results loaded page by page, and the state of the last request. The
// browser comes in through the environment, so that the tests drive it with a fake API and a manual
// clock.

// A query is sent 300 ms after the last keystroke (SEARCH-06).
export const SEARCH_DEBOUNCE_MS = 300;

export const NO_FILTERS: SearchFilters = { sources: [], themes: [], language: null };

export function countFilters(filters: SearchFilters): number {
  return filters.sources.length + filters.themes.length + (filters.language === null ? 0 : 1);
}

function sameFilters(a: SearchFilters, b: SearchFilters): boolean {
  return a.sources.join(',') === b.sources.join(',') && a.themes.join(',') === b.themes.join(',') && a.language === b.language;
}

// 2 to 200 characters once trimmed, counted as the API counts them.
function isSendable(text: string): boolean {
  const length = characterCount(text);
  return length >= MIN_SEARCH_QUERY_LENGTH && length <= MAX_SEARCH_QUERY_LENGTH;
}

export function createSearchEngine(environment: SearchEnvironment): SearchEngine {
  const query = shallowRef('');
  const filters = shallowRef<SearchFilters>(NO_FILTERS);
  const results = shallowRef<readonly ArticleDto[]>([]);
  const status = shallowRef<SearchStatus>('idle');
  const more = shallowRef<SearchMoreState>('idle');
  const generation = shallowRef(0);
  const capped = shallowRef(false);
  const rateLimitedUntil = shallowRef<number | null>(null);

  // The search the results belong to, or the one on its way.
  let current: SearchRequest | null = null;
  // The last page loaded, and whether the API has more after it.
  let page = 0;
  let hasMore = false;
  // A request of an earlier search is ignored when it comes back.
  let token = 0;
  let debounceTimer: number | null = null;
  let retryTimer: number | null = null;
  const pending = new Set<Promise<void>>();

  function clearDebounce(): void {
    if (debounceTimer !== null) {
      environment.scheduler.clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  function clearRetry(): void {
    if (retryTimer !== null) {
      environment.scheduler.clearTimeout(retryTimer);
      retryTimer = null;
    }
    rateLimitedUntil.value = null;
  }

  // Waits for the end of a rate limit (NFR-01), then runs the request again.
  function retryAfter(seconds: number, run: () => void): void {
    clearRetry();
    rateLimitedUntil.value = environment.now() + seconds * 1000;
    retryTimer = environment.scheduler.setTimeout(() => {
      retryTimer = null;
      rateLimitedUntil.value = null;
      run();
    }, seconds * 1000);
  }

  // Forgets the current search: requests on their way are ignored.
  function reset(nextStatus: SearchStatus): void {
    clearDebounce();
    clearRetry();
    token += 1;
    current = null;
    page = 0;
    hasMore = false;
    capped.value = false;
    results.value = [];
    more.value = 'idle';
    status.value = nextStatus;
  }

  // The search is still the one of the results, or of the request on its way.
  function isCurrent(text: string, chosen: SearchFilters): boolean {
    return (
      current !== null &&
      current.query === text &&
      sameFilters(current.filters, chosen) &&
      (status.value === 'searching' || status.value === 'results' || status.value === 'empty')
    );
  }

  function run(requestToken: number, pageNumber: number, request: SearchRequest): void {
    const work = (async () => {
      let result: SearchPageResult;
      try {
        result = await requestSearchPage(environment.fetch, searchUrl(request.query, request.filters, pageNumber));
      } catch (error) {
        console.error('The search request failed.', error);
        result = { kind: 'server-error' };
      }
      if (requestToken !== token) {
        return;
      }
      if (pageNumber === 1) {
        onFirstPage(result);
      } else {
        onNextPage(result, pageNumber);
      }
    })();
    pending.add(work);
    void work.finally(() => pending.delete(work));
  }

  // A new search: its first page replaces the results once it arrives. Without network, no request is
  // sent and nothing is searched locally (SEARCH-08).
  function start(request: SearchRequest): void {
    clearDebounce();
    clearRetry();
    token += 1;
    current = request;
    more.value = 'idle';
    if (!environment.isOnline()) {
      onFirstPage({ kind: 'offline' });
      return;
    }
    status.value = 'searching';
    run(token, 1, request);
  }

  function failFirstPage(nextStatus: SearchStatus): void {
    page = 0;
    hasMore = false;
    capped.value = false;
    results.value = [];
    status.value = nextStatus;
  }

  function onFirstPage(result: SearchPageResult): void {
    const request = current;
    if (request === null) {
      return;
    }
    switch (result.kind) {
      case 'page': {
        const { articles } = result.response;
        page = 1;
        hasMore = result.response.hasMore;
        capped.value = false;
        results.value = articles;
        status.value = articles.length > 0 ? 'results' : 'empty';
        generation.value += 1;
        return;
      }
      case 'offline':
        failFirstPage('offline');
        return;
      case 'rate-limited':
        failFirstPage('rate-limited');
        retryAfter(result.retryAfterSeconds, () => {
          start(request);
        });
        return;
      case 'server-error':
        failFirstPage('error');
        return;
    }
  }

  function onNextPage(result: SearchPageResult, pageNumber: number): void {
    switch (result.kind) {
      case 'page': {
        // An article collected between two pages shifts the offset: it is not listed twice.
        const known = new Set(results.value.map((article) => article.id));
        const added = result.response.articles.filter((article) => !known.has(article.id));
        results.value = [...results.value, ...added];
        page = pageNumber;
        hasMore = result.response.hasMore && pageNumber < MAX_SEARCH_PAGE;
        capped.value = pageNumber === MAX_SEARCH_PAGE && result.response.articles.length === SEARCH_PAGE_SIZE;
        more.value = 'idle';
        return;
      }
      case 'offline':
        more.value = 'offline';
        return;
      case 'rate-limited':
        more.value = 'rate-limited';
        retryAfter(result.retryAfterSeconds, () => {
          more.value = 'idle';
          fetchNextPage();
        });
        return;
      case 'server-error':
        more.value = 'error';
        return;
    }
  }

  function fetchNextPage(): void {
    const request = current;
    if (request === null || status.value !== 'results' || !hasMore || more.value === 'loading') {
      return;
    }
    if (!environment.isOnline()) {
      more.value = 'offline';
      return;
    }
    more.value = 'loading';
    run(token, page + 1, request);
  }

  function setQuery(text: string): void {
    query.value = text;
    clearDebounce();
    const trimmed = text.trim();
    if (trimmed === '') {
      reset('idle');
      return;
    }
    // A single character waits for the next one, or for a submit.
    if (!isSendable(trimmed) || isCurrent(trimmed, filters.value)) {
      return;
    }
    const chosen = filters.value;
    debounceTimer = environment.scheduler.setTimeout(() => {
      debounceTimer = null;
      start({ query: trimmed, filters: chosen });
    }, SEARCH_DEBOUNCE_MS);
  }

  function submit(): void {
    clearDebounce();
    const trimmed = query.value.trim();
    if (trimmed === '') {
      reset('idle');
      return;
    }
    if (!isSendable(trimmed)) {
      reset('too-short');
      return;
    }
    if (!isCurrent(trimmed, filters.value)) {
      start({ query: trimmed, filters: filters.value });
    }
  }

  // The filters apply at once to a sendable query; otherwise they wait for the next search.
  function setFilters(next: SearchFilters): void {
    filters.value = next;
    const trimmed = query.value.trim();
    if (isSendable(trimmed) && !isCurrent(trimmed, next)) {
      start({ query: trimmed, filters: next });
    }
  }

  function loadMore(): void {
    if (more.value === 'idle') {
      fetchNextPage();
    }
  }

  function retry(): void {
    if (status.value === 'error' && current !== null) {
      start(current);
    } else if (more.value === 'error') {
      more.value = 'idle';
      fetchNextPage();
    }
  }

  // The search resumes on its own when the network comes back (SEARCH-08).
  const removeOnline = environment.onOnline(() => {
    if (status.value === 'offline' && current !== null) {
      start(current);
    } else if (more.value === 'offline') {
      more.value = 'idle';
      fetchNextPage();
    }
  });

  async function idle(): Promise<void> {
    while (pending.size > 0) {
      await Promise.all([...pending]);
    }
  }

  function dispose(): void {
    removeOnline();
    clearDebounce();
    clearRetry();
    token += 1;
  }

  return {
    query: computed(() => query.value),
    filters: computed(() => filters.value),
    results: computed(() => results.value),
    status: computed(() => status.value),
    more: computed(() => more.value),
    generation: computed(() => generation.value),
    capped: computed(() => capped.value),
    filtered: computed(() => countFilters(filters.value) > 0),
    rateLimitedUntil: computed(() => rateLimitedUntil.value),
    setQuery,
    submit,
    setFilters,
    loadMore,
    retry,
    idle,
    dispose,
  };
}
