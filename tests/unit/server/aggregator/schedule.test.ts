import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardAgainstOverlap } from '../../../../server/aggregator/schedule';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('guardAgainstOverlap', () => {
  it('skips a run that starts while the previous one is in progress (AGG-01)', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    let release = (): void => undefined;
    let runs = 0;
    const task = guardAgainstOverlap('Collection', async () => {
      runs += 1;
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    });

    const first = task();
    await task();
    release();
    await first;
    const third = task();
    release();
    await third;

    expect(runs).toBe(2);
    expect(String(log.mock.calls[0]?.[0])).toContain('Collection skipped');
  });

  it('logs a failure and lets the next run start', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let runs = 0;
    const task = guardAgainstOverlap('Purge', () => {
      runs += 1;
      return Promise.reject(new Error('database down'));
    });

    await task();
    await task();

    expect(runs).toBe(2);
    expect(String(error.mock.calls[0]?.[0])).toContain('database down');
  });
});
