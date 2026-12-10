import type { CollectionOutcome, SourceState } from '../types/aggregator';

// Source state after a collection (docs/architecture.md, "Collecting a source", step 4; AGG-02).

export const MAX_DELAY_MS = 24 * 60 * 60 * 1000;
const MAX_ERROR_LENGTH = 1000;

export const INITIAL_SOURCE_STATE: SourceState = {
  lastAttemptAt: null,
  lastSuccessAt: null,
  nextAllowedAt: null,
  etag: null,
  lastModified: null,
  consecutiveFailures: 0,
  lastError: null,
};

// A source is due when it has never been polled or when its delay has passed.
export function isDue(state: SourceState, now: Date): boolean {
  return state.nextAllowedAt === null || state.nextAllowedAt.getTime() <= now.getTime();
}

export function nextSourceState(previous: SourceState, outcome: CollectionOutcome, now: Date, intervalMs: number): SourceState {
  const at = (delayMs: number) => new Date(now.getTime() + Math.min(delayMs, MAX_DELAY_MS));
  switch (outcome.kind) {
    case 'success':
      // 200 and 304: the validators of the response replace the stored ones.
      return {
        lastAttemptAt: now,
        lastSuccessAt: now,
        nextAllowedAt: at(intervalMs),
        etag: outcome.etag,
        lastModified: outcome.lastModified,
        consecutiveFailures: 0,
        lastError: null,
      };
    case 'deferred':
      // 429 or 503 with Retry-After: the delay imposed by the source, capped at 24 hours. It is not a
      // failure: the backoff counter is unchanged.
      return { ...previous, lastAttemptAt: now, nextAllowedAt: at(outcome.delayMs), lastError: outcome.reason };
    case 'failure': {
      // Exponential backoff, capped at 24 hours. The validators are kept: a body that failed to parse
      // must be fetched again in full.
      const consecutiveFailures = previous.consecutiveFailures + 1;
      return {
        ...previous,
        lastAttemptAt: now,
        nextAllowedAt: at(intervalMs * 2 ** consecutiveFailures),
        consecutiveFailures,
        lastError: outcome.error.slice(0, MAX_ERROR_LENGTH),
      };
    }
  }
}
