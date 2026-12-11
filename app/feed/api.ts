import type { FeedRequest } from '../../shared/types/api';
import type { FeedPageResult } from '../types/feed';
import { readApiErrorCode, readFeedResponse, readRetryAfterSeconds } from '../validation/api';

// POST /api/feed (docs/architecture.md). Every response is validated against the contract.
export const FEED_ENDPOINT = '/api/feed';

// Used when a 429 carries no readable Retry-After: the rate limiting window lasts a minute.
const DEFAULT_RETRY_AFTER_SECONDS = 60;

export async function requestFeedPage(fetchImplementation: typeof fetch, request: FeedRequest): Promise<FeedPageResult> {
  let response: Response;
  try {
    response = await fetchImplementation(FEED_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch (error) {
    // fetch rejects with a TypeError when no response comes back.
    if (error instanceof TypeError) {
      return { kind: 'offline' };
    }
    throw error;
  }

  if (response.ok) {
    const page = await readFeedResponse(response);
    return page === null ? { kind: 'server-error' } : { kind: 'page', response: page };
  }
  if (response.status === 429) {
    return { kind: 'rate-limited', retryAfterSeconds: readRetryAfterSeconds(response) ?? DEFAULT_RETRY_AFTER_SECONDS };
  }
  const code = await readApiErrorCode(response);
  if (response.status === 400 && code === 'invalid_cursor') {
    return { kind: 'invalid-cursor' };
  }
  console.warn(`POST ${FEED_ENDPOINT} failed with ${response.status} ${code ?? 'without an API error body'}.`);
  return { kind: 'server-error' };
}
