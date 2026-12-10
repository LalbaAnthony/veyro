import { describe, expect, it } from 'vitest';
import { isDatabaseUnavailable } from '../../../../server/db/errors';

function errorWithCode(code: string, options?: ErrorOptions): Error {
  return Object.assign(new Error(`failure ${code}`, options), { code });
}

describe('isDatabaseUnavailable', () => {
  it.each(['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', '57P01', '57P03', '08006', '08001'])(
    'recognizes the connection failure %s',
    (code) => {
      expect(isDatabaseUnavailable(errorWithCode(code))).toBe(true);
    },
  );

  it.each(['23505', '42P01', '28P01'])('treats the query failure %s as an internal error', (code) => {
    expect(isDatabaseUnavailable(errorWithCode(code))).toBe(false);
  });

  it('follows the cause chain of a wrapped driver error', () => {
    const wrapped = new Error('Failed query', { cause: new Error('pool', { cause: errorWithCode('ECONNREFUSED') }) });
    expect(isDatabaseUnavailable(wrapped)).toBe(true);
  });

  it('ignores an error without a code', () => {
    expect(isDatabaseUnavailable(new Error('plain'))).toBe(false);
  });
});
