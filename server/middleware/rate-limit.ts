import { defineEventHandler, getRequestHeader, getRequestIP, setResponseHeader, setResponseStatus } from 'h3';
import { clientAddress, createRateLimiter, RATE_LIMIT_WINDOW_MS, RATE_LIMITS, rateLimitedBody } from '../http/rate-limit';
import type { RateLimiter } from '../types/http';

// Rate limiting of the API (NFR-01): once a client has used the requests of its window on a route,
// 429 rate_limited with Retry-After in seconds, before the route handler runs. Neither the address
// nor the request is logged (P-02).
export function createRateLimitMiddleware(limiter: RateLimiter) {
  return defineEventHandler((event) => {
    // Without the xForwardedFor option, getRequestIP returns the address of the socket: with it, it
    // would return the first entry of X-Forwarded-For, which the client writes.
    const client = clientAddress(getRequestHeader(event, 'x-forwarded-for'), getRequestIP(event));
    const decision = limiter.hit(client, event.path);
    if (!decision.limited) {
      return undefined;
    }
    setResponseStatus(event, 429);
    setResponseHeader(event, 'retry-after', decision.retryAfterSeconds);
    setResponseHeader(event, 'cache-control', 'no-store');
    return rateLimitedBody(decision.retryAfterSeconds);
  });
}

export default createRateLimitMiddleware(createRateLimiter(RATE_LIMITS, RATE_LIMIT_WINDOW_MS, () => Date.now()));
