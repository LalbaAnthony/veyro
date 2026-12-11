import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3';
import { describe, expect, it } from 'vitest';
import { createRateLimiter, RATE_LIMIT_WINDOW_MS, RATE_LIMITS } from '../../../../server/http/rate-limit';
import { createRateLimitMiddleware } from '../../../../server/middleware/rate-limit';
import { apiErrorSchema } from '../../../../shared/validation/api';

const START = Date.parse('2026-12-11T10:00:00.000Z');

// The middleware runs before the routes, as Nitro registers server/middleware/: a request that the
// middleware refuses never reaches its handler, which counts the requests it serves.
function createServer() {
  let time = START;
  const served = { feed: 0, health: 0 };
  const handle = toWebHandler(
    createApp()
      .use(createRateLimitMiddleware(createRateLimiter(RATE_LIMITS, RATE_LIMIT_WINDOW_MS, () => time)))
      .use(
        createRouter()
          .post('/api/feed', defineEventHandler(() => ({ served: (served.feed += 1) })))
          .get('/api/health', defineEventHandler(() => ({ served: (served.health += 1) }))),
      ),
  );
  return {
    served,
    advance(milliseconds: number) {
      time += milliseconds;
    },
    send(method: string, path: string, forwardedFor?: string): Promise<Response> {
      const headers = new Headers();
      if (forwardedFor !== undefined) {
        headers.set('x-forwarded-for', forwardedFor);
      }
      return handle(new Request(`http://localhost${path}`, { method, headers }));
    },
  };
}

async function sendTimes(times: number, send: () => Promise<Response>): Promise<Response[]> {
  const responses: Response[] = [];
  for (let index = 0; index < times; index += 1) {
    responses.push(await send());
  }
  return responses;
}

describe('rate limiting middleware (NFR-01)', () => {
  it('answers 429 rate_limited with Retry-After once the window of the client is used up', async () => {
    const server = createServer();
    await sendTimes(60, () => server.send('POST', '/api/feed', '203.0.113.7'));
    server.advance(12_000);

    const response = await server.send('POST', '/api/feed', '203.0.113.7');

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('48');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(apiErrorSchema.parse(await response.json())).toEqual({
      error: { code: 'rate_limited', message: 'Rate limit reached: retry in 48 s.' },
    });
    expect(server.served.feed).toBe(60);
  });

  it('serves the client again once its window has ended', async () => {
    const server = createServer();
    await sendTimes(61, () => server.send('POST', '/api/feed', '203.0.113.7'));

    server.advance(RATE_LIMIT_WINDOW_MS);
    const response = await server.send('POST', '/api/feed', '203.0.113.7');

    expect(response.status).toBe(200);
    expect(server.served.feed).toBe(61);
  });

  it('ignores the X-Forwarded-For entries written by the client', async () => {
    const server = createServer();
    let spoofed = 0;
    const responses = await sendTimes(61, () => server.send('POST', '/api/feed', `10.0.0.${(spoofed += 1)}, 203.0.113.7`));

    expect(responses.map((response) => response.status).at(-1)).toBe(429);
    expect((await server.send('POST', '/api/feed', '203.0.113.7, 203.0.113.8')).status).toBe(200);
  });

  it('counts the encoded and trailing slash forms of a route path with the route', async () => {
    const server = createServer();
    await sendTimes(20, () => server.send('POST', '/api/feed/', '203.0.113.7'));
    await sendTimes(20, () => server.send('POST', '/api/%66eed', '203.0.113.7'));
    await sendTimes(20, () => server.send('POST', '/api/feed?x=1', '203.0.113.7'));

    expect((await server.send('POST', '/api/feed', '203.0.113.7')).status).toBe(429);
    expect(server.served.feed).toBe(60);
  });

  it('never limits /api/health', async () => {
    const server = createServer();
    const responses = await sendTimes(100, () => server.send('GET', '/api/health', '203.0.113.7'));

    expect(responses.every((response) => response.status === 200)).toBe(true);
  });
});
