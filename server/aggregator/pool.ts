// Runs tasks with at most `concurrency` at a time and never two tasks with the same key at once,
// such as two requests to the same host (AGG-02). Starts tasks in the given order, skipping those
// whose key is busy. Resolves once every task has settled; rejects with every error if any failed.
export function runPool<T>(
  tasks: readonly T[],
  options: { readonly concurrency: number; readonly keyOf: (task: T) => string },
  run: (task: T) => Promise<void>,
): Promise<void> {
  const pending = [...tasks];
  const busyKeys = new Set<string>();
  const errors: Error[] = [];
  let running = 0;

  return new Promise((resolve, reject) => {
    const launch = (): void => {
      if (pending.length === 0 && running === 0) {
        if (errors.length === 0) {
          resolve();
        } else {
          reject(new AggregateError(errors, `${errors.length} task(s) failed.`));
        }
        return;
      }
      let index = 0;
      while (index < pending.length && running < options.concurrency) {
        const task = pending[index];
        if (task === undefined) {
          break;
        }
        const key = options.keyOf(task);
        if (busyKeys.has(key)) {
          index += 1;
          continue;
        }
        pending.splice(index, 1);
        busyKeys.add(key);
        running += 1;
        const execute = async (): Promise<void> => {
          try {
            await run(task);
          } catch (error) {
            errors.push(error instanceof Error ? error : new Error('A task rejected with a value that is not an Error.', { cause: error }));
          } finally {
            busyKeys.delete(key);
            running -= 1;
            launch();
          }
        };
        void execute();
      }
    };
    launch();
  });
}
