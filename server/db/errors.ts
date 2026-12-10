// Error codes meaning that the database cannot be reached, as opposed to a failing query: network
// errors of Node, connection errors of postgres.js, and the SQLSTATE codes of a server that is
// shutting down or starting (57P01 to 57P03) or of a broken connection (class 08).
const UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'CONNECT_TIMEOUT',
  'CONNECTION_CLOSED',
  'CONNECTION_ENDED',
  'CONNECTION_DESTROYED',
  '57P01',
  '57P02',
  '57P03',
]);

// Drizzle wraps driver errors: the cause chain is followed, up to a few levels.
const MAX_CAUSE_DEPTH = 5;

function isUnavailableCode(code: string): boolean {
  return UNAVAILABLE_CODES.has(code) || /^08[0-9A-Z]{3}$/.test(code);
}

export function isDatabaseUnavailable(error: Error): boolean {
  let current: Error | undefined = error;
  for (let depth = 0; current !== undefined && depth <= MAX_CAUSE_DEPTH; depth += 1) {
    if ('code' in current && typeof current.code === 'string' && isUnavailableCode(current.code)) {
      return true;
    }
    current = current.cause instanceof Error ? current.cause : undefined;
  }
  return false;
}
