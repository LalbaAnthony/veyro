import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../../server/http/api';
import { parseFeedRequest } from '../../../../server/validation/request';

const VALID = {
  session: { seed: 'AAAAAAAAAAAAAAAAAAAAAA', asOf: null },
  cursor: null,
  preferences: { disabledSources: ['the-verge'], disabledLanguages: [], disabledThemes: [], excludedKeywords: ['crypto'] },
  exclude: [],
};

// The error a request is rejected with.
function rejectionOf(text: string): ApiError {
  try {
    parseFeedRequest(text);
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error('The request was accepted.');
}

describe('parseFeedRequest', () => {
  it('reads a valid feed request', () => {
    expect(parseFeedRequest(JSON.stringify(VALID))).toEqual(VALID);
  });

  it('rejects a body that is not JSON (400 invalid_request)', () => {
    expect(rejectionOf('{"session":')).toMatchObject({ status: 400, code: 'invalid_request', message: 'The body is not valid JSON.' });
  });

  it('names the invalid fields (400 invalid_request)', () => {
    const rejection = rejectionOf(JSON.stringify({ ...VALID, session: { seed: 'short', asOf: 'yesterday' } }));

    expect(rejection).toMatchObject({ status: 400, code: 'invalid_request' });
    expect(rejection.message).toMatch(/^session\.seed: must be 16 bytes in base64url; session\.asOf: /);
  });

  it('reports at most 5 issues', () => {
    const rejection = rejectionOf(JSON.stringify({ ...VALID, exclude: Array.from({ length: 20 }, (_, index) => `not an identifier ${index}`) }));

    expect(rejection.message).toMatch(/^(?:exclude\.\d+: must be an article identifier(?:; |$)){5}$/);
  });

  it('rejects a body that is not an object', () => {
    const rejection = rejectionOf('[]');

    expect(rejection.code).toBe('invalid_request');
    expect(rejection.message).toMatch(/^body: /);
  });
});
