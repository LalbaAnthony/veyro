import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../../server/http/api';
import { parseFeedRequest, parseSearchQuery } from '../../../../server/validation/request';

const VALID = {
  session: { seed: 'AAAAAAAAAAAAAAAAAAAAAA', asOf: null },
  cursor: null,
  preferences: { disabledSources: ['the-verge'], disabledLanguages: [], disabledThemes: [], excludedKeywords: ['crypto'] },
  exclude: [],
};

// The error a request is rejected with.
function rejectionOf(text: string): ApiError {
  return rejectionFrom(() => parseFeedRequest(text));
}

function rejectionFrom(parse: () => void): ApiError {
  try {
    parse();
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

describe('parseSearchQuery', () => {
  it('reads a valid search query and ignores the other parameters (SEARCH-05)', () => {
    expect(parseSearchQuery({ q: ' rust ', sources: 'lobsters,linuxfr', themes: 'dev', language: 'fr', page: '2', disabledSources: 'lobsters' })).toEqual({
      q: 'rust',
      sources: ['lobsters', 'linuxfr'],
      themes: ['dev'],
      language: 'fr',
      page: 2,
    });
  });

  it('rejects a repeated parameter (400 invalid_request)', () => {
    const rejection = rejectionFrom(() => parseSearchQuery({ q: ['rust', 'go'] }));

    expect(rejection).toMatchObject({ status: 400, code: 'invalid_request' });
    expect(rejection.message).toMatch(/^q: /);
  });

  it('names the invalid parameters (400 invalid_request, SEARCH-06)', () => {
    const rejection = rejectionFrom(() => parseSearchQuery({ q: 'a', page: '26' }));

    expect(rejection).toMatchObject({ status: 400, code: 'invalid_request' });
    expect(rejection.message).toMatch(/^q: must be at least 2 characters; page: /);
  });
});
