import { describe, expect, it } from 'vitest';
import { clientAddress, createRateLimiter, RATE_LIMIT_WINDOW_MS, RATE_LIMITS, rateLimitedBody } from '../../../../server/http/rate-limit';
import { apiErrorSchema } from '../../../../shared/validation/api';

const START = Date.parse('2026-12-11T10:00:00.000Z');

// A limiter on the limits of the API, with a clock the test moves.
function limiterAt(start: number) {
  let time = start;
  const limiter = createRateLimiter(RATE_LIMITS, RATE_LIMIT_WINDOW_MS, () => time);
  return {
    limiter,
    advance: (milliseconds: number) => {
      time += milliseconds;
    },
  };
}

function hitTimes(hit: () => { readonly limited: boolean }, times: number): number {
  let allowed = 0;
  for (let index = 0; index < times; index += 1) {
    if (!hit().limited) {
      allowed += 1;
    }
  }
  return allowed;
}

describe('createRateLimiter (NFR-01)', () => {
  it('allows 60 requests a minute on /api/feed and 30 on /api/search, then refuses the next ones', () => {
    const { limiter } = limiterAt(START);

    expect(hitTimes(() => limiter.hit('203.0.113.7', '/api/feed'), 60)).toBe(60);
    expect(limiter.hit('203.0.113.7', '/api/feed')).toEqual({ limited: true, retryAfterSeconds: 60 });
    expect(hitTimes(() => limiter.hit('203.0.113.7', '/api/search'), 30)).toBe(30);
    expect(limiter.hit('203.0.113.7', '/api/search').limited).toBe(true);
  });

  it('gives the seconds left in the window as Retry-After, rounded up and at least 1', () => {
    const { limiter, advance } = limiterAt(START);
    hitTimes(() => limiter.hit('203.0.113.7', '/api/search'), 30);

    advance(20_500);
    expect(limiter.hit('203.0.113.7', '/api/search')).toEqual({ limited: true, retryAfterSeconds: 40 });
    advance(39_400);
    expect(limiter.hit('203.0.113.7', '/api/search')).toEqual({ limited: true, retryAfterSeconds: 1 });
  });

  it('resets the count when the window of the client ends, not on the minute of the clock', () => {
    const { limiter, advance } = limiterAt(START);
    advance(45_000);
    hitTimes(() => limiter.hit('203.0.113.7', '/api/feed'), 60);

    // 15 seconds later the minute of the clock has changed, but not the window of the client.
    advance(15_000);
    expect(limiter.hit('203.0.113.7', '/api/feed').limited).toBe(true);
    advance(45_000);
    expect(hitTimes(() => limiter.hit('203.0.113.7', '/api/feed'), 61)).toBe(60);
  });

  it('counts each client and each route separately', () => {
    const { limiter } = limiterAt(START);
    hitTimes(() => limiter.hit('203.0.113.7', '/api/feed'), 60);

    expect(limiter.hit('203.0.113.7', '/api/feed').limited).toBe(true);
    expect(limiter.hit('203.0.113.8', '/api/feed').limited).toBe(false);
    expect(limiter.hit('203.0.113.7', '/api/search').limited).toBe(false);
  });

  it('never limits /api/health and the paths without a limit', () => {
    const { limiter } = limiterAt(START);

    for (const path of ['/api/health', '/api/unknown', '/', '/_nuxt/entry.js']) {
      expect(hitTimes(() => limiter.hit('203.0.113.7', path), 100), path).toBe(100);
    }
  });

  it('counts the paths that the router serves as the same route together', () => {
    const { limiter } = limiterAt(START);

    for (const path of ['/api/feed', '/api/feed/', '/api/feed?x=1']) {
      hitTimes(() => limiter.hit('203.0.113.7', path), 20);
    }

    expect(limiter.hit('203.0.113.7', '/api/feed').limited).toBe(true);
  });

  it('keeps counting correctly after expired windows are swept', () => {
    const { limiter, advance } = limiterAt(START);
    hitTimes(() => limiter.hit('203.0.113.7', '/api/feed'), 60);
    advance(RATE_LIMIT_WINDOW_MS);
    hitTimes(() => limiter.hit('203.0.113.8', '/api/feed'), 60);

    expect(limiter.hit('203.0.113.8', '/api/feed').limited).toBe(true);
    expect(hitTimes(() => limiter.hit('203.0.113.7', '/api/feed'), 61)).toBe(60);
  });
});

describe('clientAddress (NFR-01)', () => {
  it('takes the last entry of X-Forwarded-For, the one Apache appends', () => {
    expect(clientAddress('203.0.113.7', '172.18.0.1')).toBe('203.0.113.7');
    expect(clientAddress('198.51.100.1, 10.0.0.1,203.0.113.7 ', '172.18.0.1')).toBe('203.0.113.7');
    expect(clientAddress('2001:db8::1', undefined)).toBe('2001:db8::1');
  });

  it('ignores the entries written by the client', () => {
    expect(clientAddress('198.51.100.1, 203.0.113.7', undefined)).toBe(clientAddress('10.0.0.9, 203.0.113.7', undefined));
  });

  it('falls back to the address of the socket without a usable header', () => {
    expect(clientAddress(undefined, '127.0.0.1')).toBe('127.0.0.1');
    expect(clientAddress('', '127.0.0.1')).toBe('127.0.0.1');
    expect(clientAddress('203.0.113.7, ', '127.0.0.1')).toBe('127.0.0.1');
    expect(clientAddress(undefined, undefined)).toBe('unknown');
  });
});

describe('rateLimitedBody (NFR-01)', () => {
  it('uses the JSON error format of the API with the rate_limited code', () => {
    expect(apiErrorSchema.parse(rateLimitedBody(42))).toEqual({
      error: { code: 'rate_limited', message: 'Rate limit reached: retry in 42 s.' },
    });
  });
});
