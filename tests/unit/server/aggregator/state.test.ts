import { describe, expect, it } from 'vitest';
import { INITIAL_SOURCE_STATE, isDue, MAX_DELAY_MS, nextSourceState } from '../../../../server/aggregator/state';
import type { SourceState } from '../../../../server/types/aggregator';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;

function after(ms: number): Date {
  return new Date(NOW.getTime() + ms);
}

const FAILING: SourceState = {
  ...INITIAL_SOURCE_STATE,
  lastSuccessAt: new Date('2026-12-09T00:00:00.000Z'),
  etag: '"v1"',
  lastModified: 'Wed, 09 Dec 2026 00:00:00 GMT',
  consecutiveFailures: 2,
  lastError: 'HTTP 500.',
};

describe('isDue', () => {
  it('is due when never polled or when its delay has passed (AGG-02)', () => {
    expect(isDue(INITIAL_SOURCE_STATE, NOW)).toBe(true);
    expect(isDue({ ...INITIAL_SOURCE_STATE, nextAllowedAt: NOW }, NOW)).toBe(true);
    expect(isDue({ ...INITIAL_SOURCE_STATE, nextAllowedAt: after(1) }, NOW)).toBe(false);
  });
});

describe('nextSourceState', () => {
  it('waits the minimum interval after a success and resets the backoff (AGG-02)', () => {
    expect(nextSourceState(FAILING, { kind: 'success', etag: '"v2"', lastModified: null }, NOW, HOUR)).toEqual({
      lastAttemptAt: NOW,
      lastSuccessAt: NOW,
      nextAllowedAt: after(HOUR),
      etag: '"v2"',
      lastModified: null,
      consecutiveFailures: 0,
      lastError: null,
    });
  });

  it('honors Retry-After, capped at 24 hours, without counting a failure (AGG-02)', () => {
    expect(nextSourceState(FAILING, { kind: 'deferred', delayMs: 2 * HOUR, reason: 'HTTP 429 with Retry-After' }, NOW, HOUR)).toEqual({
      ...FAILING,
      lastAttemptAt: NOW,
      nextAllowedAt: after(2 * HOUR),
      lastError: 'HTTP 429 with Retry-After',
    });
    expect(nextSourceState(FAILING, { kind: 'deferred', delayMs: 48 * HOUR, reason: 'r' }, NOW, HOUR).nextAllowedAt).toEqual(after(MAX_DELAY_MS));
  });

  it('backs off exponentially after each failure and keeps the validators (AGG-02)', () => {
    const first = nextSourceState(INITIAL_SOURCE_STATE, { kind: 'failure', error: 'Timed out' }, NOW, HOUR);
    expect(first).toMatchObject({ consecutiveFailures: 1, nextAllowedAt: after(2 * HOUR), lastError: 'Timed out' });

    expect(nextSourceState(FAILING, { kind: 'failure', error: 'HTTP 500.' }, NOW, HOUR)).toEqual({
      ...FAILING,
      lastAttemptAt: NOW,
      nextAllowedAt: after(8 * HOUR),
      consecutiveFailures: 3,
    });
  });

  it('caps the backoff at 24 hours (AGG-02)', () => {
    const state = nextSourceState({ ...FAILING, consecutiveFailures: 10 }, { kind: 'failure', error: 'x' }, NOW, HOUR);
    expect(state.nextAllowedAt).toEqual(after(MAX_DELAY_MS));
  });

  it('truncates a long error message', () => {
    const state = nextSourceState(INITIAL_SOURCE_STATE, { kind: 'failure', error: 'x'.repeat(5000) }, NOW, HOUR);
    expect(state.lastError).toHaveLength(1000);
  });
});
