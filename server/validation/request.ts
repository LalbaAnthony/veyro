import type { ZodError } from 'zod';
import type { FeedRequest, SearchQuery } from '../../shared/types/api';
import { feedRequestSchema, searchQuerySchema } from '../../shared/validation/api';
import { ApiError } from '../http/api';

// A few issues are enough to fix a request; a list of 3,000 invalid identifiers would not be read.
const MAX_REPORTED_ISSUES = 5;

// "field.path: message" for each issue, without the received values.
function describeIssues(error: ZodError): string {
  return error.issues
    .slice(0, MAX_REPORTED_ISSUES)
    .map((issue) => `${issue.path.length === 0 ? 'body' : issue.path.map(String).join('.')}: ${issue.message}`)
    .join('; ');
}

// Body of POST /api/feed (docs/architecture.md, "POST /api/feed"): 400 invalid_request when it is
// not JSON or not a valid request.
export function parseFeedRequest(text: string): FeedRequest {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ApiError(400, 'invalid_request', 'The body is not valid JSON.', { cause: error });
    }
    throw error;
  }
  const result = feedRequestSchema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(400, 'invalid_request', describeIssues(result.error));
  }
  return result.data;
}

// Query string of GET /api/search (docs/architecture.md, "GET /api/search"), as parsed by h3: a
// repeated parameter is an array, which is rejected. Other parameters, preferences included, are
// ignored (SEARCH-05). 400 invalid_request when it is not a valid search.
export function parseSearchQuery(raw: unknown): SearchQuery {
  const result = searchQuerySchema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(400, 'invalid_request', describeIssues(result.error));
  }
  return result.data;
}
