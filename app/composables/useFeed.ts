import { createFeedEngine } from '../feed/engine';
import { randomSeed } from '../feed/rules';
import { openVeyroDatabase } from '../storage/database';
import type { FeedEngine, FeedEnvironment } from '../types/feed';
import { usePreferences } from './usePreferences';

// The feed of the document, a singleton: leaving the feed and coming back keeps the session and the
// position (NAV-02). It starts on first use, which is the cold start of the feed (FEED-01).
let engine: FeedEngine | null = null;

function browserEnvironment(): FeedEnvironment {
  return {
    fetch: (input, init) => fetch(input, init),
    openDatabase: openVeyroDatabase,
    preferences: usePreferences().preferences,
    now: () => Date.now(),
    randomSeed,
    scheduler: {
      setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
      clearTimeout: (handle) => {
        window.clearTimeout(handle);
      },
    },
    onOnline: (callback) => {
      window.addEventListener('online', callback);
      return () => {
        window.removeEventListener('online', callback);
      };
    },
    isVisible: () => document.visibilityState === 'visible',
    onVisibilityChange: (callback) => {
      document.addEventListener('visibilitychange', callback);
      return () => {
        document.removeEventListener('visibilitychange', callback);
      };
    },
  };
}

export function useFeed(): FeedEngine {
  if (engine === null) {
    engine = createFeedEngine(browserEnvironment());
    // Failures are handled by the engine, which shows them as its error state.
    void engine.start();
  }
  return engine;
}
