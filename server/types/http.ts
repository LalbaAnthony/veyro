import type { ApiError } from '../../shared/types/api';

// What an API handler sends: its status and its JSON body, the error body of the contract on failure.
export interface ApiResult<T> {
  readonly status: number;
  readonly body: T | ApiError;
}
