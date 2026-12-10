import { createServer } from 'node:http';
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { defaultFetchPolicy, fetchFeed, parseRetryAfter } from '../../../../server/aggregator/fetch';
import type { FetchPolicy } from '../../../../server/types/aggregator';

// A local HTTP stub: the tests never reach the real sources. The policy allows http: for it.
let respond: (request: IncomingMessage, response: ServerResponse) => void = (_request, response) => {
  response.end();
};
const received: IncomingHttpHeaders[] = [];
const server = createServer((request, response) => {
  received.push(request.headers);
  respond(request, response);
});
let origin = '';

const POLICY: FetchPolicy = {
  userAgent: 'VeyroBot/1.0 (+https://veyro.test)',
  timeoutMs: 300,
  maxRedirects: 5,
  maxBodyBytes: 1024,
  allowedProtocols: ['http:'],
};
const NO_VALIDATORS = { etag: null, lastModified: null };

beforeAll(async () => {
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The stub has no TCP address.');
  }
  origin = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
});

beforeEach(() => {
  received.length = 0;
});

describe('fetchFeed', () => {
  it('sends the User-Agent and the conditional headers, and returns the body and its validators (AGG-02)', async () => {
    respond = (_request, response) => {
      response.writeHead(200, { 'content-type': 'application/rss+xml; charset=utf-8', etag: '"v2"', 'last-modified': 'Thu, 10 Dec 2026 10:00:00 GMT' });
      response.end('<rss/>');
    };

    const outcome = await fetchFeed(`${origin}/feed`, { etag: '"v1"', lastModified: 'Wed, 09 Dec 2026 10:00:00 GMT' }, POLICY);

    expect(outcome).toEqual({ kind: 'ok', body: '<rss/>', url: `${origin}/feed`, etag: '"v2"', lastModified: 'Thu, 10 Dec 2026 10:00:00 GMT' });
    expect(received[0]).toMatchObject({
      'user-agent': 'VeyroBot/1.0 (+https://veyro.test)',
      'if-none-match': '"v1"',
      'if-modified-since': 'Wed, 09 Dec 2026 10:00:00 GMT',
    });
  });

  it('omits the conditional headers on the first request', async () => {
    respond = (_request, response) => {
      response.end('<rss/>');
    };

    await fetchFeed(`${origin}/feed`, NO_VALIDATORS, POLICY);

    expect(received[0]).not.toHaveProperty('if-none-match');
    expect(received[0]).not.toHaveProperty('if-modified-since');
  });

  it('reports 304 as not modified, keeping the stored validators (AGG-02)', async () => {
    respond = (_request, response) => {
      response.writeHead(304);
      response.end();
    };

    expect(await fetchFeed(`${origin}/feed`, { etag: '"v1"', lastModified: null }, POLICY)).toEqual({
      kind: 'not_modified',
      etag: '"v1"',
      lastModified: null,
    });
  });

  it('follows up to 5 redirects', async () => {
    respond = (request, response) => {
      const hop = Number(/\/hop\/(\d+)/.exec(request.url ?? '')?.[1] ?? '0');
      if (hop < 5) {
        response.writeHead(302, { location: `/hop/${hop + 1}` });
        response.end();
      } else {
        response.end('final');
      }
    };

    expect(await fetchFeed(`${origin}/hop/0`, NO_VALIDATORS, POLICY)).toMatchObject({ kind: 'ok', body: 'final', url: `${origin}/hop/5` });
    expect(received).toHaveLength(6);
  });

  it('fails after more than 5 redirects', async () => {
    respond = (_request, response) => {
      response.writeHead(301, { location: '/loop' });
      response.end();
    };

    await expect(fetchFeed(`${origin}/loop`, NO_VALIDATORS, POLICY)).rejects.toThrow('More than 5 redirects.');
    expect(received).toHaveLength(6);
  });

  it('refuses a redirect to a protocol that is not allowed', async () => {
    respond = (_request, response) => {
      response.writeHead(302, { location: 'https://127.0.0.1:1/feed' });
      response.end();
    };

    await expect(fetchFeed(`${origin}/feed`, NO_VALIDATORS, POLICY)).rejects.toThrow(/Refused https: URL/);
  });

  it('only requests https: URLs by default (AGG-02)', async () => {
    await expect(fetchFeed(`${origin}/feed`, NO_VALIDATORS, defaultFetchPolicy('https://veyro.test'))).rejects.toThrow(/Refused http: URL/);
    expect(received).toHaveLength(0);
  });

  it('times out when the server does not answer', async () => {
    respond = () => {
      // Never answers.
    };

    await expect(fetchFeed(`${origin}/slow`, NO_VALIDATORS, POLICY)).rejects.toThrow('Timed out after 300 ms.');
  });

  it('times out when the body never ends', async () => {
    respond = (_request, response) => {
      response.writeHead(200);
      response.write('<rss>');
    };

    await expect(fetchFeed(`${origin}/slow-body`, NO_VALIDATORS, POLICY)).rejects.toThrow('Timed out after 300 ms.');
  });

  it.each([429, 503])('returns the Retry-After delay of HTTP %i (AGG-02)', async (status) => {
    respond = (_request, response) => {
      response.writeHead(status, { 'retry-after': '120' });
      response.end();
    };

    expect(await fetchFeed(`${origin}/feed`, NO_VALIDATORS, POLICY)).toEqual({ kind: 'retry_after', status, delayMs: 120_000 });
  });

  it('fails on 429 without Retry-After', async () => {
    respond = (_request, response) => {
      response.writeHead(429);
      response.end();
    };

    await expect(fetchFeed(`${origin}/feed`, NO_VALIDATORS, POLICY)).rejects.toThrow('HTTP 429.');
  });

  it('fails on an error status', async () => {
    respond = (_request, response) => {
      response.writeHead(500);
      response.end('oops');
    };

    await expect(fetchFeed(`${origin}/feed`, NO_VALIDATORS, POLICY)).rejects.toThrow('HTTP 500.');
  });

  it('refuses a body whose declared length exceeds the limit', async () => {
    respond = (_request, response) => {
      response.writeHead(200, { 'content-length': '2048' });
      response.end('x'.repeat(2048));
    };

    await expect(fetchFeed(`${origin}/big`, NO_VALIDATORS, POLICY)).rejects.toThrow('Body of 2048 bytes exceeds the limit of 1024 bytes.');
  });

  it('stops reading a streamed body that exceeds the limit', async () => {
    respond = (_request, response) => {
      response.writeHead(200, { 'transfer-encoding': 'chunked' });
      for (let chunk = 0; chunk < 4; chunk += 1) {
        response.write('x'.repeat(512));
      }
      response.end();
    };

    await expect(fetchFeed(`${origin}/big`, NO_VALIDATORS, POLICY)).rejects.toThrow('Body exceeds the limit of 1024 bytes.');
  });

  it('decodes the body with the charset of the Content-Type header', async () => {
    respond = (_request, response) => {
      response.writeHead(200, { 'content-type': 'application/xml; charset=ISO-8859-1' });
      response.end(Buffer.from([0x43, 0x61, 0x66, 0xe9]));
    };

    expect(await fetchFeed(`${origin}/latin1`, NO_VALIDATORS, POLICY)).toMatchObject({ body: 'Café' });
  });

  it('decodes the body with the encoding of the XML declaration', async () => {
    respond = (_request, response) => {
      response.writeHead(200, { 'content-type': 'application/xml' });
      response.end(Buffer.concat([Buffer.from('<?xml version="1.0" encoding="iso-8859-1"?><t>'), Buffer.from([0xe9]), Buffer.from('</t>')]));
    };

    expect(await fetchFeed(`${origin}/latin1`, NO_VALIDATORS, POLICY)).toMatchObject({ body: '<?xml version="1.0" encoding="iso-8859-1"?><t>é</t>' });
  });
});

describe('parseRetryAfter', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');

  it('reads a number of seconds', () => {
    expect(parseRetryAfter('3600', now)).toBe(3_600_000);
  });

  it('reads an HTTP date', () => {
    expect(parseRetryAfter('Thu, 10 Dec 2026 13:00:00 GMT', now)).toBe(3_600_000);
    expect(parseRetryAfter('Thu, 10 Dec 2026 11:00:00 GMT', now)).toBe(0);
  });

  it.each([null, 'soon', '-5'])('ignores %j', (value) => {
    expect(parseRetryAfter(value, now)).toBeNull();
  });
});
