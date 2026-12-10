import { defineEventHandler, setResponseHeader, setResponseStatus } from 'h3';
import { answerUnmatchedApiRoute } from '../http/routes';

// Every request under /api that no route serves: 404 not_found, or 405 method_not_allowed with an
// Allow header when the route exists for other methods, in the JSON error format of the contract.
// Without it, the router of Nitro would fall back to the application shell with a 200.
export default defineEventHandler((event) => {
  const response = answerUnmatchedApiRoute(event.method, event.path);
  setResponseStatus(event, response.status);
  setResponseHeader(event, 'cache-control', 'no-store');
  if (response.allow !== null) {
    setResponseHeader(event, 'allow', response.allow);
  }
  return response.body;
});
