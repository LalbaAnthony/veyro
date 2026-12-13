import { computed, shallowRef } from 'vue';
import { createFeedEngine } from '../../../app/feed/engine';
import { defaultPreferences } from '../../../app/storage/preferences';
import { bytesToBase64url } from '../../../shared/text/base64url';
import type { ApiErrorCode, FeedArticleDto, FeedRequest, FilterPreferences } from '../../../shared/types/api';
import { feedRequestSchema } from '../../../shared/validation/api';
import type { DeferredReply, FeedHarness, FeedReply, ManualScheduler } from '../../types/app/feed';
import { deleteTestDatabase, openTestDatabase, referenceTime, testFeedArticle } from '../storage/support';

// Feed engine tests: a fake POST /api/feed, a manual clock, fake-indexeddb.

export function createManualScheduler(start = referenceTime()): ManualScheduler {
  let now = start;
  let lastHandle = 0;
  const timers = new Map<number, { readonly at: number; readonly callback: () => void }>();
  return {
    now: () => now,
    setTimeout: (callback, delayMs) => {
      lastHandle += 1;
      timers.set(lastHandle, { at: now + delayMs, callback });
      return lastHandle;
    },
    clearTimeout: (handle) => {
      timers.delete(handle);
    },
    advance: (ms) => {
      const target = now + ms;
      for (;;) {
        const due = [...timers.entries()]
          .filter(([, timer]) => timer.at <= target)
          .sort(([handleA, a], [handleB, b]) => a.at - b.at || handleA - handleB)[0];
        if (due === undefined) {
          break;
        }
        const [handle, timer] = due;
        timers.delete(handle);
        now = timer.at;
        timer.callback();
      }
      now = target;
    },
  };
}

// The seed of the n-th session started by the harness.
export function testSeed(n: number): string {
  return bytesToBase64url(new Uint8Array(16).fill(n));
}

export const TEST_AS_OF = new Date(referenceTime()).toISOString();

// Articles numbered from `first`, alternately from Lobsters (even) and Hacker News (odd) when `mixed`.
export function testArticles(first: number, count: number, mixed = false): FeedArticleDto[] {
  return Array.from({ length: count }, (_, offset) => {
    const n = first + offset;
    return testFeedArticle(n, mixed && n % 2 === 1 ? { sourceId: 'hacker-news' } : {});
  });
}

function jsonResponse(status: number, body: object, headers: Readonly<Record<string, string>> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

export function pageResponse(articles: readonly FeedArticleDto[], nextCursor: string | null, asOf = TEST_AS_OF): Response {
  return jsonResponse(200, { asOf, articles, nextCursor });
}

export function errorResponse(status: number, code: ApiErrorCode, headers: Readonly<Record<string, string>> = {}): Response {
  return jsonResponse(status, { error: { code, message: 'Test error.' } }, headers);
}

export function deferredReply(): DeferredReply {
  let resolve: (reply: Response | 'offline') => void = () => undefined;
  const reply = new Promise<Response | 'offline'>((settle) => {
    resolve = settle;
  });
  return { reply, resolve };
}

export async function createFeedHarness(initialPreferences: FilterPreferences = defaultPreferences()): Promise<FeedHarness> {
  const database = await openTestDatabase();
  const preferences = shallowRef(initialPreferences);
  const scheduler = createManualScheduler();
  const requests: FeedRequest[] = [];
  const replies: FeedReply[] = [];
  let unanswered = 0;
  let visible = true;
  let sessions = 0;
  const onlineCallbacks = new Set<() => void>();
  const visibilityCallbacks = new Set<() => void>();

  const fakeFetch: typeof fetch = async (_input, init) => {
    requests.push(feedRequestSchema.parse(await new Response(init?.body).json()));
    const next = replies.shift();
    if (next === undefined) {
      unanswered += 1;
      throw new TypeError('No reply was set for this feed request.');
    }
    const reply = await next;
    if (reply === 'offline') {
      throw new TypeError('Failed to fetch');
    }
    return reply;
  };

  const engine = createFeedEngine({
    fetch: fakeFetch,
    openDatabase: () => Promise.resolve(database),
    preferences: computed(() => preferences.value),
    now: scheduler.now,
    randomSeed: () => {
      sessions += 1;
      return testSeed(sessions);
    },
    scheduler: { setTimeout: scheduler.setTimeout, clearTimeout: scheduler.clearTimeout },
    onOnline: (callback) => {
      onlineCallbacks.add(callback);
      return () => {
        onlineCallbacks.delete(callback);
      };
    },
    isVisible: () => visible,
    onVisibilityChange: (callback) => {
      visibilityCallbacks.add(callback);
      return () => {
        visibilityCallbacks.delete(callback);
      };
    },
  });

  return {
    engine,
    database,
    preferences,
    scheduler,
    requests,
    reply: (...next) => {
      replies.push(...next);
    },
    unanswered: () => unanswered,
    setVisible: (next) => {
      visible = next;
      for (const callback of visibilityCallbacks) {
        callback();
      }
    },
    goOnline: () => {
      for (const callback of onlineCallbacks) {
        callback();
      }
    },
    close: async () => {
      engine.dispose();
      await engine.idle();
      await deleteTestDatabase(database);
    },
  };
}
