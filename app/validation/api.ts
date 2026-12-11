import { z } from 'zod';
import { apiErrorSchema, feedResponseSchema, searchResponseSchema } from '../../shared/validation/api';
import type { ApiErrorCode, FeedResponse, SearchResponse } from '../../shared/types/api';

// Bodies and headers of the API responses read by the client (docs/architecture.md, "API contract").

// The JSON body of a response, or null after a warning when it is not JSON.
async function readJsonBody(response: Response): Promise<unknown> {
  try {
    const body: unknown = await response.json();
    return body;
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.warn(`The API answered ${response.status} with a body that is not JSON.`);
      return null;
    }
    throw error;
  }
}

// Null after a warning when the body does not match the contract.
export async function readFeedResponse(response: Response): Promise<FeedResponse | null> {
  const result = feedResponseSchema.safeParse(await readJsonBody(response));
  if (result.success) {
    return result.data;
  }
  console.warn(`Invalid response of POST /api/feed:\n${z.prettifyError(result.error)}`);
  return null;
}

// Null after a warning when the body does not match the contract.
export async function readSearchResponse(response: Response): Promise<SearchResponse | null> {
  const result = searchResponseSchema.safeParse(await readJsonBody(response));
  if (result.success) {
    return result.data;
  }
  console.warn(`Invalid response of GET /api/search:\n${z.prettifyError(result.error)}`);
  return null;
}

// The code of an error response, or null when its body is not the error format of the API.
export async function readApiErrorCode(response: Response): Promise<ApiErrorCode | null> {
  const result = apiErrorSchema.safeParse(await readJsonBody(response));
  return result.success ? result.data.error.code : null;
}

const retryAfterSchema = z.coerce.number().int().positive();

// The delay of the Retry-After header in seconds, or null when it is absent or not a positive number
// of seconds.
export function readRetryAfterSeconds(response: Response): number | null {
  const result = retryAfterSchema.safeParse(response.headers.get('retry-after') ?? undefined);
  return result.success ? result.data : null;
}
