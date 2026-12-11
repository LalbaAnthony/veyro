import type { ApiError } from '../../shared/types/api';

// What an API handler sends: its status and its JSON body, the error body of the contract on failure.
export interface ApiResult<T> {
  readonly status: number;
  readonly body: T | ApiError;
}

// Methods served by the API routes.
export type HttpMethod = 'GET' | 'POST';

// Fixed rate limiting window of a client on a route: opened by its first request.
export interface RateLimitWindow {
  // Milliseconds since the epoch.
  readonly start: number;
  readonly count: number;
}

// Outcome of a request against the rate limit of its route.
export type RateLimitDecision =
  | { readonly limited: false }
  | { readonly limited: true; readonly retryAfterSeconds: number };

export interface RateLimiter {
  // Counts a request of the client on the path, already decoded by h3, and tells whether it exceeds
  // the limit of its route. A path without a limit is never counted.
  hit(client: string, path: string): RateLimitDecision;
}

// Response to a request under /api that no route serves.
export interface UnmatchedRouteResponse {
  readonly status: 404 | 405;
  // Value of the Allow header: the methods the route serves, for a 405 only.
  readonly allow: string | null;
  readonly body: ApiError;
}
