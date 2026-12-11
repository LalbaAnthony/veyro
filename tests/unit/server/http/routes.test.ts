import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerUnmatchedApiRoute, API_ROUTES } from '../../../../server/http/routes';

// A route file of server/api/: `<name>.<method>.ts`.
const ROUTE_FILE = /^(?<name>[a-z0-9-]+)\.(?<method>get|post|put|patch|delete)\.ts$/;
// The files of server/api/ that answer the requests no route serves.
const UNMATCHED_FILES = ['[...].ts', 'index.ts'];

describe('API_ROUTES', () => {
  it('lists every route file of server/api/ with its methods', () => {
    const routes: Record<string, string[]> = {};
    for (const file of readdirSync(new URL('../../../../server/api/', import.meta.url))) {
      if (UNMATCHED_FILES.includes(file)) {
        continue;
      }
      const groups = ROUTE_FILE.exec(file)?.groups;
      const name = groups?.['name'];
      const method = groups?.['method'];
      if (name === undefined || method === undefined) {
        throw new Error(`server/api/${file} is not named <name>.<method>.ts: it would serve every method.`);
      }
      const path = `/api/${name}`;
      routes[path] = [...(routes[path] ?? []), method.toUpperCase()].toSorted();
    }

    expect(routes).toEqual(Object.fromEntries(Object.entries(API_ROUTES).map(([path, methods]) => [path, methods.toSorted()])));
  });
});

describe('answerUnmatchedApiRoute', () => {
  it('answers 404 not_found for a path without a route', () => {
    expect(answerUnmatchedApiRoute('GET', '/api/unknown?q=1')).toEqual({
      status: 404,
      allow: null,
      body: { error: { code: 'not_found', message: 'No API route matches this path.' } },
    });
  });

  it('answers 405 method_not_allowed with the methods of the route, whatever its query string or trailing slash', () => {
    for (const path of ['/api/feed', '/api/feed/', '/api/feed?x=1']) {
      expect(answerUnmatchedApiRoute('DELETE', path)).toEqual({
        status: 405,
        allow: 'POST',
        body: { error: { code: 'method_not_allowed', message: 'DELETE is not allowed on this route: use POST.' } },
      });
    }
  });

  // The router of Nitro removes one trailing slash: it does not serve /api/feed// as /api/feed.
  it('answers 404 not_found for a route path followed by several slashes', () => {
    expect(answerUnmatchedApiRoute('POST', '/api/feed//').status).toBe(404);
  });
});
