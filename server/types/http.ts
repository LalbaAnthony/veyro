import type { ApiError } from '../../shared/types/api';

// What an API handler sends: its status and its JSON body, the error body of the contract on failure.
export interface ApiResult<T> {
  readonly status: number;
  readonly body: T | ApiError;
}

// Methods served by the API routes.
export type HttpMethod = 'GET' | 'POST';

// Response to a request under /api that no route serves.
export interface UnmatchedRouteResponse {
  readonly status: 404 | 405;
  // Value of the Allow header: the methods the route serves, for a 405 only.
  readonly allow: string | null;
  readonly body: ApiError;
}
