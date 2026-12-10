import { log } from '../log';

// Wraps a scheduled task so that a run starting while the previous one is still in progress is
// skipped, whatever triggered it (startup or schedule). A failure is logged and does not stop the
// scheduler.
export function guardAgainstOverlap(name: string, task: () => Promise<void>): () => Promise<void> {
  let running = false;
  return async () => {
    if (running) {
      log('warn', `${name} skipped: the previous run is still in progress`);
      return;
    }
    running = true;
    try {
      await task();
    } catch (error) {
      log('error', `${name} failed`, { error: error instanceof Error ? (error.stack ?? error.message) : 'A value that is not an Error was thrown.' });
    } finally {
      running = false;
    }
  };
}
