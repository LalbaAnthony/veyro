import type { HttpMethod, UnmatchedRouteResponse } from '../types/http';

// Methods served by each API route, one file per route and method in server/api/
// (`<name>.<method>.ts`). A test checks this table against the files.
export const API_ROUTES: Readonly<Record<string, readonly HttpMethod[]>> = {
  '/api/feed': ['POST'],
  '/api/health': ['GET'],
  '/api/search': ['GET'],
};

// The path as the router of Nitro matches it: without its query string and one trailing slash. h3
// has already decoded the path of the event.
export function routePath(path: string): string {
  const withoutQuery = path.split('?', 1)[0] ?? '';
  return withoutQuery.replace(/\/$/, '') || '/';
}

// A request under /api that no route serves (decision of the project owner, 2026-12-10): 404
// not_found for a path without a route, 405 method_not_allowed with the methods of the route for
// any other method, HEAD and OPTIONS included.
export function answerUnmatchedApiRoute(method: string, path: string): UnmatchedRouteResponse {
  const methods = API_ROUTES[routePath(path)];
  if (methods === undefined) {
    return { status: 404, allow: null, body: { error: { code: 'not_found', message: 'No API route matches this path.' } } };
  }
  return {
    status: 405,
    allow: methods.join(', '),
    body: { error: { code: 'method_not_allowed', message: `${method} is not allowed on this route: use ${methods.join(' or ')}.` } },
  };
}
