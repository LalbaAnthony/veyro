import type { ApiError } from '../../shared/types/api';
import type { RateLimitDecision, RateLimiter, RateLimitWindow } from '../types/http';
import { routePath } from './routes';

// Rate limiting of the API (NFR-01, docs/architecture.md, "Rate limiting"), without h3: the
// middleware in server/middleware/ applies it.

// Requests allowed per client and per window on each route. /api/health and every other path have
// no limit.
export const RATE_LIMITS: Readonly<Record<string, number>> = {
  '/api/feed': 60,
  '/api/search': 30,
};

export const RATE_LIMIT_WINDOW_MS = 60_000;

// The client IP address: the last entry of X-Forwarded-For, the one Apache appends. The entries
// before it are written by the client and ignored. Without the header (development, tests), the
// address of the socket.
export function clientAddress(forwardedFor: string | undefined, socketAddress: string | undefined): string {
  const last = forwardedFor?.split(',').at(-1)?.trim();
  if (last !== undefined && last !== '') {
    return last;
  }
  return socketAddress ?? 'unknown';
}

// Fixed windows per client and route, opened by the first request of the client on the route. The
// counters live in memory: a single app instance, reset by a restart. Expired windows are swept
// once per window length, so the map holds at most the clients of the last two windows.
export function createRateLimiter(
  limits: Readonly<Record<string, number>>,
  windowMs: number,
  now: () => number,
): RateLimiter {
  const windows = new Map<string, RateLimitWindow>();
  let lastSweep = now();

  function sweep(time: number): void {
    if (time - lastSweep < windowMs) {
      return;
    }
    lastSweep = time;
    for (const [key, window] of windows) {
      if (time - window.start >= windowMs) {
        windows.delete(key);
      }
    }
  }

  function hit(client: string, path: string): RateLimitDecision {
    const route = routePath(path);
    const limit = limits[route];
    if (limit === undefined) {
      return { limited: false };
    }
    const time = now();
    sweep(time);
    const key = `${route} ${client}`;
    const current = windows.get(key);
    const window = current === undefined || time - current.start >= windowMs ? { start: time, count: 0 } : current;
    if (window.count >= limit) {
      return { limited: true, retryAfterSeconds: Math.max(1, Math.ceil((window.start + windowMs - time) / 1000)) };
    }
    windows.set(key, { start: window.start, count: window.count + 1 });
    return { limited: false };
  }

  return { hit };
}

export function rateLimitedBody(retryAfterSeconds: number): ApiError {
  return { error: { code: 'rate_limited', message: `Rate limit reached: retry in ${retryAfterSeconds} s.` } };
}
