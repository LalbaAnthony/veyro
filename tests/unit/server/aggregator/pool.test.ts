import { describe, expect, it } from 'vitest';
import { runPool } from '../../../../server/aggregator/pool';

function tick(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 5);
  });
}

describe('runPool', () => {
  it('runs at most `concurrency` tasks at once and never two with the same key (AGG-02)', async () => {
    const tasks = [
      { id: 1, host: 'a' },
      { id: 2, host: 'a' },
      { id: 3, host: 'b' },
      { id: 4, host: 'c' },
      { id: 5, host: 'd' },
      { id: 6, host: 'e' },
      { id: 7, host: 'a' },
    ];
    const active = new Set<string>();
    let maxActive = 0;
    const done: number[] = [];

    await runPool(tasks, { concurrency: 4, keyOf: (task) => task.host }, async (task) => {
      expect(active.has(task.host)).toBe(false);
      active.add(task.host);
      maxActive = Math.max(maxActive, active.size);
      await tick();
      active.delete(task.host);
      done.push(task.id);
    });

    expect(maxActive).toBe(4);
    expect(done.toSorted((left, right) => left - right)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('runs every task when one fails, then rejects with its error (AGG-04)', async () => {
    const done: number[] = [];
    const run = runPool([1, 2, 3], { concurrency: 2, keyOf: String }, async (task) => {
      await tick();
      if (task === 1) {
        throw new Error('task 1 failed');
      }
      done.push(task);
    });

    await expect(run).rejects.toThrow(AggregateError);
    expect(done).toEqual([2, 3]);
  });

  it('resolves at once without tasks', async () => {
    await expect(runPool([], { concurrency: 4, keyOf: String }, () => Promise.resolve())).resolves.toBeUndefined();
  });
});
