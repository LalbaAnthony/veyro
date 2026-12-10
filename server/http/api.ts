import type { ApiErrorCode } from '../../shared/types/api';
import { isDatabaseUnavailable } from '../db/errors';
import { log } from '../log';
import type { ApiResult } from '../types/http';

// Error handling of the API handlers, without h3: the handlers in server/api/ send the result.

// An error with its response: status and code of the contract (docs/architecture.md, "API contract").
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.status = status;
    this.code = code;
  }
}

// h3 reports an unreadable body or query by throwing an error that carries a 400 `statusCode`.
function isBadRequest(error: Error): boolean {
  return 'statusCode' in error && error.statusCode === 400;
}

function toApiError(error: Error): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (isDatabaseUnavailable(error)) {
    return new ApiError(503, 'unavailable', 'The database is unreachable.', { cause: error });
  }
  if (isBadRequest(error)) {
    return new ApiError(400, 'invalid_request', error.message, { cause: error });
  }
  return new ApiError(500, 'internal_error', 'Internal error.', { cause: error });
}

function describeCause(error: ApiError): string | null {
  if (!(error.cause instanceof Error)) {
    return null;
  }
  return error.cause.stack ?? `${error.cause.name}: ${error.cause.message}`;
}

// Runs a handler and turns any error into the JSON error body of the contract with its status.
// Server-side failures are logged with the path only, never the query string or the body (P-02).
export async function runApiHandler<T>(path: string, handler: () => Promise<T>): Promise<ApiResult<T>> {
  try {
    return { status: 200, body: await handler() };
  } catch (error) {
    const failure = toApiError(
      error instanceof Error ? error : new Error('A value that is not an Error was thrown.', { cause: error }),
    );
    if (failure.status >= 500) {
      log(failure.status === 503 ? 'warn' : 'error', failure.message, {
        path: path.split('?', 1)[0] ?? '',
        code: failure.code,
        cause: describeCause(failure),
      });
    }
    return { status: failure.status, body: { error: { code: failure.code, message: failure.message } } };
  }
}
