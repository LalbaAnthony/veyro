import type { SearchFilters, SearchPageResult } from '../types/search';
import { readApiErrorCode, readRetryAfterSeconds, readSearchResponse } from '../validation/api';

// GET /api/search (docs/architecture.md). No preference is sent (SEARCH-05, PREF-07); every response
// is validated against the contract.
export const SEARCH_ENDPOINT = '/api/search';

// Used when a 429 carries no readable Retry-After: the rate limiting window lasts a minute.
const DEFAULT_RETRY_AFTER_SECONDS = 60;

// The URL of a page of results: the trimmed query, then the filters that narrow the search.
export function searchUrl(query: string, filters: SearchFilters, page: number): string {
  const parameters = new URLSearchParams({ q: query.trim() });
  if (filters.sources.length > 0) {
    parameters.set('sources', filters.sources.join(','));
  }
  if (filters.themes.length > 0) {
    parameters.set('themes', filters.themes.join(','));
  }
  if (filters.language !== null) {
    parameters.set('language', filters.language);
  }
  parameters.set('page', String(page));
  return `${SEARCH_ENDPOINT}?${parameters.toString()}`;
}

export async function requestSearchPage(fetchImplementation: typeof fetch, url: string): Promise<SearchPageResult> {
  let response: Response;
  try {
    response = await fetchImplementation(url);
  } catch (error) {
    // fetch rejects with a TypeError when no response comes back.
    if (error instanceof TypeError) {
      return { kind: 'offline' };
    }
    throw error;
  }

  if (response.ok) {
    const page = await readSearchResponse(response);
    return page === null ? { kind: 'server-error' } : { kind: 'page', response: page };
  }
  if (response.status === 429) {
    return { kind: 'rate-limited', retryAfterSeconds: readRetryAfterSeconds(response) ?? DEFAULT_RETRY_AFTER_SECONDS };
  }
  const code = await readApiErrorCode(response);
  console.warn(`GET ${SEARCH_ENDPOINT} failed with ${response.status} ${code ?? 'without an API error body'}.`);
  return { kind: 'server-error' };
}
