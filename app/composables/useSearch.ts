import { createSearchEngine } from '../search/engine';
import type { SearchEngine } from '../types/search';

// The search of the document, a singleton: leaving Search and coming back finds the query, the
// filters and the results. Nothing goes to the URL or to the browser storage.
let engine: SearchEngine | null = null;
// The scroll position of the results, kept with them.
let scrollTop = 0;

export function saveSearchScroll(top: number): void {
  scrollTop = top;
}

export function savedSearchScroll(): number {
  return scrollTop;
}

export function useSearch(): SearchEngine {
  engine ??= createSearchEngine({
    fetch: (input, init) => fetch(input, init),
    now: () => Date.now(),
    scheduler: {
      setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
      clearTimeout: (handle) => {
        window.clearTimeout(handle);
      },
    },
    isOnline: () => navigator.onLine,
    onOnline: (callback) => {
      window.addEventListener('online', callback);
      return () => {
        window.removeEventListener('online', callback);
      };
    },
  });
  return engine;
}
