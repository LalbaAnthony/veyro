import type { ArticleDto } from '../../shared/types/api';
import { createFeedEngine } from '../feed/engine';
import { randomSeed } from '../feed/rules';
import { veyroDatabase } from '../storage/database';
import { markArticleSeen } from '../storage/seen';
import { toSnapshot } from '../storage/snapshot';
import type { FeedEngine, FeedEnvironment } from '../types/feed';
import { usePreferences } from './usePreferences';

// The feed of the document, a singleton: leaving the feed and coming back keeps the session and the
// position (NAV-02). It starts on first use, which is the cold start of the feed (FEED-01).
let engine: FeedEngine | null = null;

function browserEnvironment(): FeedEnvironment {
  return {
    fetch: (input, init) => fetch(input, init),
    openDatabase: veyroDatabase,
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

// An article opened on another screen (ART-06): seen, at the top of the history. The feed, once
// started, also takes it out of the articles ahead; before that, opening an article from Search does
// not start a feed session, and the stored reserve loses it in the same transaction.
export async function markSeenElsewhere(article: ArticleDto): Promise<void> {
  if (engine !== null) {
    await engine.markSeen(article);
    return;
  }
  try {
    await markArticleSeen(await veyroDatabase(), toSnapshot(article), Date.now());
  } catch (error) {
    console.error('The article could not be recorded as seen.', error);
  }
}
