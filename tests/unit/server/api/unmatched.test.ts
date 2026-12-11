import { createApp, createRouter, defineEventHandler, toWebHandler } from 'h3';
import { describe, expect, it } from 'vitest';
import unmatched from '../../../../server/api/[...]';
import apiRoot from '../../../../server/api/index';
import { apiErrorSchema } from '../../../../shared/validation/api';

// The routes as Nitro registers them: one method per route file, /api and the catch-all of /api for
// every method, and the application shell for any other path.
const handle = toWebHandler(
  createApp().use(
    createRouter()
      .post('/api/feed', defineEventHandler(() => ({ route: 'feed' })))
      .get('/api/health', defineEventHandler(() => ({ route: 'health' })))
      .use('/api', apiRoot)
      .use('/api/**', unmatched)
      .use('/**', defineEventHandler(() => 'shell')),
  ),
);

function send(method: string, path: string): Promise<Response> {
  return handle(new Request(`http://localhost${path}`, { method }));
}

describe('API requests that no route serves', () => {
  it('answers a path without a route with 404 not_found, in the JSON error format', async () => {
    for (const path of ['/api/does-not-exist', '/api/feed/extra', '/api', '/api/', '/api/feed//']) {
      const response = await send('GET', path);

      expect(response.status, path).toBe(404);
      expect(response.headers.get('content-type')).toBe('application/json');
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('allow')).toBeNull();
      expect(apiErrorSchema.parse(await response.json())).toEqual({ error: { code: 'not_found', message: 'No API route matches this path.' } });
    }
  });

  it('answers a method that the route does not serve with 405 method_not_allowed and the Allow header', async () => {
    const response = await send('GET', '/api/feed');

    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(apiErrorSchema.parse(await response.json())).toEqual({
      error: { code: 'method_not_allowed', message: 'GET is not allowed on this route: use POST.' },
    });

    for (const method of ['POST', 'HEAD', 'OPTIONS']) {
      const other = await send(method, '/api/health');
      expect(other.status, method).toBe(405);
      expect(other.headers.get('allow')).toBe('GET');
    }
  });

  it('leaves the API routes and the application shell as they are', async () => {
    expect(await (await send('POST', '/api/feed')).json()).toEqual({ route: 'feed' });
    expect(await (await send('GET', '/api/health')).json()).toEqual({ route: 'health' });
    expect(await (await send('GET', '/sources')).text()).toBe('shell');
  });
});
