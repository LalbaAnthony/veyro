import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OFFLINE_RETRY_MS, SEEN_DELAY_MS } from '../../../app/feed/rules';
import { readHistory } from '../../../app/storage/history';
import { defaultPreferences } from '../../../app/storage/preferences';
import { readQueue, replaceQueue } from '../../../app/storage/queue';
import { markArticleSeen } from '../../../app/storage/seen';
import { readSession, writeSession } from '../../../app/storage/session';
import { toSnapshot } from '../../../app/storage/snapshot';
import type { ArticleDto, FeedArticleDto } from '../../../shared/types/api';
import type { FeedHarness } from '../../types/app/feed';
import { HOUR_MS, referenceTime, testFeedArticle } from '../storage/support';
import {
  createFeedHarness,
  deferredReply,
  errorResponse,
  pageResponse,
  TEST_AS_OF,
  testArticles,
  testSeed,
} from './support';

let harness: FeedHarness;

function ids(articles: readonly ArticleDto[]): string[] {
  return articles.map((article) => article.id);
}

// A session of 200 articles: four full pages, then a fifth page that ends the session.
function replyFullSession(mixed = false): void {
  harness.reply(
    pageResponse(testArticles(0, 50, mixed), 'cursor-1'),
    pageResponse(testArticles(50, 50, mixed), 'cursor-2'),
    pageResponse(testArticles(100, 50, mixed), 'cursor-3'),
    pageResponse(testArticles(150, 50, mixed), 'cursor-4'),
  );
}

async function storeSession(cursor: string | null, reserve: readonly FeedArticleDto[]): Promise<void> {
  await writeSession(harness.database, { seed: testSeed(9), asOf: TEST_AS_OF, cursor, exhausted: cursor === null });
  await replaceQueue(harness.database, reserve);
}

function moveForward(steps: number): void {
  for (let step = 0; step < steps; step += 1) {
    harness.engine.next();
  }
}

async function seenIds(): Promise<string[]> {
  return (await harness.database.getAllKeys('seen')).map(String);
}

describe('feed engine', () => {
  beforeEach(async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    harness = await createFeedHarness();
  });

  afterEach(async () => {
    const unanswered = harness.unanswered();
    await harness.close();
    vi.restoreAllMocks();
    expect(unanswered).toBe(0);
  });

  describe('session (FEED-01, FEED-03, FEED-11)', () => {
    it('starts a session on a cold start with network and replaces the reserve (FEED-01, FEED-03)', async () => {
      await storeSession('stored-cursor', testArticles(500, 5));
      replyFullSession();

      await harness.engine.start();
      await harness.engine.idle();

      expect(harness.requests[0]).toMatchObject({ session: { seed: testSeed(1), asOf: null }, cursor: null });
      expect(harness.requests.slice(1).map((request) => request.session)).toEqual([
        { seed: testSeed(1), asOf: TEST_AS_OF },
        { seed: testSeed(1), asOf: TEST_AS_OF },
        { seed: testSeed(1), asOf: TEST_AS_OF },
      ]);
      expect(harness.requests.map((request) => request.cursor)).toEqual([null, 'cursor-1', 'cursor-2', 'cursor-3']);
      expect(ids(await readQueue(harness.database))).toEqual(ids(testArticles(0, 200)));
      expect(await readSession(harness.database)).toEqual({ seed: testSeed(1), asOf: TEST_AS_OF, cursor: 'cursor-4', exhausted: false });
      expect(harness.engine.current.value).toEqual(testFeedArticle(0));
    });

    it('shows the first article as soon as the first page arrives, then fills the reserve (FEED-11)', async () => {
      const second = deferredReply();
      harness.reply(pageResponse(testArticles(0, 50), 'cursor-1'), second.reply);
      expect(harness.engine.tail.value).toBe('loading');

      await harness.engine.start();

      expect(harness.engine.current.value).toEqual(testFeedArticle(0));
      await vi.waitFor(() => {
        expect(harness.requests).toHaveLength(2);
      });
      expect(harness.engine.articles.value).toHaveLength(50);
      second.resolve(pageResponse(testArticles(50, 10), null));
      await harness.engine.idle();
      expect(harness.engine.articles.value).toHaveLength(60);
    });

    it('sends the preferences and the most recently seen articles of the recent window (PREF-07)', async () => {
      const preferences = { ...defaultPreferences(), disabledSources: ['korben'], excludedKeywords: ['crypto'] };
      harness.preferences.value = preferences;
      await markArticleSeen(harness.database, toSnapshot(testFeedArticle(3)), referenceTime(-3 * HOUR_MS));
      await markArticleSeen(harness.database, toSnapshot(testFeedArticle(1)), referenceTime(-HOUR_MS));
      await markArticleSeen(harness.database, toSnapshot(testFeedArticle(2)), referenceTime(-2 * HOUR_MS));
      await markArticleSeen(harness.database, toSnapshot(testFeedArticle(80)), referenceTime(-HOUR_MS));
      harness.reply(pageResponse(testArticles(10, 3), null));

      await harness.engine.start();

      expect(harness.requests[0]).toMatchObject({
        preferences,
        exclude: ids([testFeedArticle(1), testFeedArticle(2), testFeedArticle(3)]),
      });
    });

    it('refills the reserve once it holds fewer than 100 unseen articles (FEED-11)', async () => {
      replyFullSession();
      await harness.engine.start();
      await harness.engine.idle();

      moveForward(100);
      await harness.engine.idle();
      expect(harness.requests).toHaveLength(4);

      harness.reply(pageResponse(testArticles(200, 10), null));
      harness.engine.next();
      await harness.engine.idle();

      expect(harness.requests).toHaveLength(5);
      expect(harness.requests[4]).toMatchObject({ session: { seed: testSeed(1), asOf: TEST_AS_OF }, cursor: 'cursor-4' });
      expect(await readQueue(harness.database)).toHaveLength(109);
    });

    it('drops seen articles of phase 2 and loads the next page when a whole page is filtered out (FEED-11)', async () => {
      const old = testArticles(100, 50);
      for (const article of old) {
        await markArticleSeen(harness.database, toSnapshot(article), referenceTime(-HOUR_MS));
      }
      harness.reply(
        pageResponse(testArticles(0, 50), 'cursor-1'),
        pageResponse(old, 'cursor-2'),
        pageResponse(testArticles(150, 10), null),
      );

      await harness.engine.start();
      await harness.engine.idle();

      expect(harness.requests).toHaveLength(3);
      expect(harness.requests[1]?.exclude).toEqual([]);
      expect(ids(harness.engine.articles.value)).toEqual(ids([...testArticles(0, 50), ...testArticles(150, 10)]));
      expect(ids(await readQueue(harness.database))).toEqual(ids(harness.engine.articles.value));
    });
  });

  describe('seen articles (FEED-07, FEED-08)', () => {
    beforeEach(async () => {
      harness.reply(pageResponse(testArticles(0, 5), null));
      await harness.engine.start();
      await harness.engine.idle();
    });

    it('marks the current article seen after 2 continuous seconds: seen, history, out of the reserve (FEED-08)', async () => {
      harness.engine.activate();
      harness.scheduler.advance(SEEN_DELAY_MS - 1);
      await harness.engine.idle();
      expect(await seenIds()).toEqual([]);

      harness.scheduler.advance(1);
      await harness.engine.idle();

      expect(await seenIds()).toEqual([testFeedArticle(0).id]);
      expect(ids(await readHistory(harness.database))).toEqual([testFeedArticle(0).id]);
      expect(ids(await readQueue(harness.database))).toEqual(ids(testArticles(1, 4)));
    });

    it('starts the count again when the current article changes (FEED-08)', async () => {
      harness.engine.activate();
      harness.scheduler.advance(1500);
      harness.engine.next();
      harness.scheduler.advance(1500);
      await harness.engine.idle();
      expect(await seenIds()).toEqual([]);

      harness.scheduler.advance(500);
      await harness.engine.idle();

      expect(await seenIds()).toEqual([testFeedArticle(1).id]);
    });

    it('pauses the count while the app is in the background and starts it again from zero (FEED-08)', async () => {
      harness.engine.activate();
      harness.scheduler.advance(1500);
      harness.setVisible(false);
      harness.scheduler.advance(10_000);
      harness.setVisible(true);
      harness.scheduler.advance(SEEN_DELAY_MS - 1);
      await harness.engine.idle();
      expect(await seenIds()).toEqual([]);

      harness.scheduler.advance(1);
      await harness.engine.idle();

      expect(await seenIds()).toEqual([testFeedArticle(0).id]);
    });

    it('counts only while the feed is displayed, and keeps the position when the feed is left (FEED-08, NAV-02)', async () => {
      harness.engine.next();
      harness.engine.activate();
      harness.scheduler.advance(1500);
      harness.engine.deactivate();
      harness.scheduler.advance(10_000);
      await harness.engine.idle();
      expect(await seenIds()).toEqual([]);

      harness.engine.activate();
      expect(harness.engine.current.value).toEqual(testFeedArticle(1));
      harness.scheduler.advance(SEEN_DELAY_MS);
      await harness.engine.idle();

      expect(await seenIds()).toEqual([testFeedArticle(1).id]);
    });

    it('keeps a seen article in memory so that the user can go back to it, without seeing it twice (FEED-07)', async () => {
      harness.engine.activate();
      harness.scheduler.advance(SEEN_DELAY_MS);
      harness.engine.next();
      harness.engine.previous();
      harness.scheduler.advance(SEEN_DELAY_MS);
      await harness.engine.idle();

      expect(harness.engine.current.value).toEqual(testFeedArticle(0));
      expect(await readHistory(harness.database)).toHaveLength(1);
    });

    it('drops from the articles ahead an article seen on another screen (FEED-07, ART-06)', async () => {
      await harness.engine.markSeen(testFeedArticle(3));

      expect(ids(harness.engine.articles.value)).toEqual(ids([testFeedArticle(0), testFeedArticle(1), testFeedArticle(2), testFeedArticle(4)]));
      expect(ids(await readQueue(harness.database))).toEqual(ids(harness.engine.articles.value));
    });

    it('never offers a seen article again in a later session (FEED-07)', async () => {
      harness.engine.activate();
      harness.scheduler.advance(SEEN_DELAY_MS);
      moveForward(5);
      expect(harness.engine.tail.value).toBe('end');
      harness.reply(pageResponse([testFeedArticle(0), testFeedArticle(10)], null));

      await harness.engine.refresh();

      expect(harness.requests[1]?.exclude).toEqual([testFeedArticle(0).id]);
      expect(ids(harness.engine.articles.value)).toEqual([testFeedArticle(10).id]);
    });
  });

  describe('preferences (FEED-14, FEED-15)', () => {
    it('filters the reserve on a change and goes on with the same session and the new preferences (FEED-15)', async () => {
      replyFullSession(true);
      await harness.engine.start();
      await harness.engine.idle();
      const preferences = { ...defaultPreferences(), disabledSources: ['hacker-news'] };

      harness.preferences.value = preferences;
      await harness.engine.idle();

      expect(harness.engine.articles.value).toHaveLength(100);
      expect(harness.engine.articles.value.every((article) => article.sourceId === 'lobsters')).toBe(true);
      expect(ids(await readQueue(harness.database))).toEqual(ids(harness.engine.articles.value));
      expect(harness.requests).toHaveLength(4);

      harness.reply(pageResponse([testFeedArticle(201, { sourceId: 'hacker-news' }), testFeedArticle(202)], null));
      harness.engine.next();
      await harness.engine.idle();

      expect(harness.requests[4]).toMatchObject({ session: { seed: testSeed(1) }, cursor: 'cursor-4', preferences });
      expect(harness.engine.articles.value.at(-1)).toEqual(testFeedArticle(202));
    });

    it('shows the no source state without any request, then starts the session once a source is visible (FEED-14)', async () => {
      harness.preferences.value = { ...defaultPreferences(), disabledLanguages: ['en', 'fr'] };

      await harness.engine.start();
      await harness.engine.idle();

      expect(harness.engine.noVisibleSource.value).toBe(true);
      expect(harness.engine.tail.value).toBe('no-source');
      expect(harness.requests).toHaveLength(0);

      harness.reply(pageResponse(testArticles(0, 3), null));
      harness.preferences.value = defaultPreferences();
      await harness.engine.idle();

      expect(harness.requests[0]).toMatchObject({ session: { seed: testSeed(1), asOf: null }, cursor: null });
      expect(harness.engine.current.value).toEqual(testFeedArticle(0));
    });
  });

  describe('states (FEED-02, FEED-12, FEED-13, FEED-16, NFR-01)', () => {
    it('presents the stored reserve minus the articles seen since on a cold start without network (FEED-02)', async () => {
      await storeSession('stored-cursor', testArticles(0, 5));
      await harness.database.put('seen', { id: testFeedArticle(2).id, publishedAt: referenceTime(-2 * HOUR_MS), seenAt: referenceTime() });
      harness.reply('offline');

      await harness.engine.start();
      await harness.engine.idle();

      expect(harness.engine.loadState.value).toBe('offline');
      expect(ids(harness.engine.articles.value)).toEqual(ids([testFeedArticle(0), testFeedArticle(1), testFeedArticle(3), testFeedArticle(4)]));
      expect(harness.engine.tail.value).toBeNull();
      expect(ids(await readQueue(harness.database))).toEqual(ids(harness.engine.articles.value));
    });

    it('resumes loading in the same session when the network returns (FEED-13)', async () => {
      await storeSession('stored-cursor', testArticles(0, 2));
      harness.reply('offline');
      await harness.engine.start();
      moveForward(2);
      expect(harness.engine.tail.value).toBe('offline');

      harness.reply(pageResponse(testArticles(10, 3), null));
      harness.goOnline();
      await harness.engine.idle();

      expect(harness.requests[1]).toMatchObject({ session: { seed: testSeed(9), asOf: TEST_AS_OF }, cursor: 'stored-cursor' });
      expect(harness.engine.current.value).toEqual(testFeedArticle(10));
    });

    it('tries again every 30 seconds without network (FEED-13)', async () => {
      harness.reply('offline');
      await harness.engine.start();
      expect(harness.engine.tail.value).toBe('offline');

      harness.reply('offline');
      harness.scheduler.advance(OFFLINE_RETRY_MS);
      await harness.engine.idle();
      expect(harness.requests).toHaveLength(2);
      expect(harness.engine.tail.value).toBe('offline');

      harness.reply(pageResponse(testArticles(0, 3), null));
      harness.scheduler.advance(OFFLINE_RETRY_MS - 1);
      await harness.engine.idle();
      expect(harness.requests).toHaveLength(2);
      harness.scheduler.advance(1);
      await harness.engine.idle();

      expect(harness.requests[2]).toMatchObject({ session: { seed: testSeed(3), asOf: null }, cursor: null });
      expect(harness.engine.current.value).toEqual(testFeedArticle(0));
    });

    it('shows the end screen once both phases are exhausted, and Refresh starts a new session (FEED-12)', async () => {
      harness.reply(pageResponse(testArticles(0, 3), null));
      await harness.engine.start();
      await harness.engine.idle();
      moveForward(3);
      expect(harness.engine.tail.value).toBe('end');
      harness.engine.previous();
      expect(harness.engine.current.value).toEqual(testFeedArticle(2));
      harness.engine.next();

      harness.reply(pageResponse(testArticles(10, 3), null));
      await harness.engine.refresh();

      expect(harness.requests[1]).toMatchObject({ session: { seed: testSeed(2), asOf: null }, cursor: null });
      expect(harness.engine.index.value).toBe(0);
      expect(ids(harness.engine.articles.value)).toEqual(ids(testArticles(10, 3)));
      expect(harness.engine.tail.value).toBeNull();
    });

    it('goes on with the reserve after a server error, then shows the error state and retries on Retry (FEED-16)', async () => {
      harness.reply(pageResponse(testArticles(0, 50), 'cursor-1'), errorResponse(500, 'internal_error'));
      await harness.engine.start();
      await harness.engine.idle();
      expect(harness.engine.loadState.value).toBe('error');
      expect(harness.engine.tail.value).toBeNull();
      expect(harness.engine.endState.value).toBe('error');

      moveForward(50);
      await harness.engine.idle();
      expect(harness.requests).toHaveLength(2);
      expect(harness.engine.tail.value).toBe('error');

      harness.reply(pageResponse(testArticles(50, 3), null));
      await harness.engine.retry();

      expect(harness.requests[2]).toMatchObject({ session: { seed: testSeed(1) }, cursor: 'cursor-1' });
      expect(harness.engine.current.value).toEqual(testFeedArticle(50));
    });

    it('presents the stored reserve after a server error on a cold start, and Retry starts the session (FEED-01, FEED-16)', async () => {
      await storeSession('stored-cursor', testArticles(0, 2));
      harness.reply(errorResponse(503, 'unavailable'));
      await harness.engine.start();
      expect(harness.engine.current.value).toEqual(testFeedArticle(0));
      moveForward(2);
      expect(harness.engine.tail.value).toBe('error');

      harness.reply(pageResponse(testArticles(10, 3), null));
      await harness.engine.retry();

      expect(harness.requests[1]).toMatchObject({ session: { seed: testSeed(2), asOf: null }, cursor: null });
      expect(harness.engine.current.value).toEqual(testFeedArticle(10));
    });

    it('waits for the delay of Retry-After when the rate limit is reached (NFR-01)', async () => {
      harness.reply(errorResponse(429, 'rate_limited', { 'retry-after': '30' }));
      await harness.engine.start();
      expect(harness.engine.tail.value).toBe('rate-limited');
      expect(harness.engine.rateLimitedUntil.value).toBe(referenceTime(30_000));

      harness.reply(pageResponse(testArticles(0, 3), null));
      harness.scheduler.advance(29_999);
      await harness.engine.idle();
      expect(harness.requests).toHaveLength(1);
      harness.scheduler.advance(1);
      await harness.engine.idle();

      expect(harness.requests[1]).toMatchObject({ session: { seed: testSeed(2), asOf: null }, cursor: null });
      expect(harness.engine.rateLimitedUntil.value).toBeNull();
      expect(harness.engine.current.value).toEqual(testFeedArticle(0));
    });

    it('starts a new session on an unreadable cursor and keeps the current article (FEED-01)', async () => {
      const second = deferredReply();
      harness.reply(pageResponse(testArticles(0, 50), 'cursor-1'), second.reply);
      await harness.engine.start();
      moveForward(5);

      harness.reply(pageResponse(testArticles(50, 50), 'cursor-9'), pageResponse([], null));
      second.resolve(errorResponse(400, 'invalid_cursor'));
      await harness.engine.idle();

      expect(harness.requests[2]).toMatchObject({ session: { seed: testSeed(2), asOf: null }, cursor: null });
      expect(harness.engine.index.value).toBe(0);
      expect(ids(harness.engine.articles.value)).toEqual(ids([testFeedArticle(5), ...testArticles(50, 50)]));
      expect(ids(await readQueue(harness.database))).toEqual(ids(harness.engine.articles.value));
    });

    it('shows the error state when the server refuses the cursor of a session it has just started (FEED-16)', async () => {
      harness.reply(
        pageResponse(testArticles(0, 1), 'cursor-1'),
        errorResponse(400, 'invalid_cursor'),
        pageResponse(testArticles(10, 1), 'cursor-2'),
        errorResponse(400, 'invalid_cursor'),
      );
      await harness.engine.start();
      await harness.engine.idle();

      expect(harness.requests).toHaveLength(4);
      expect(harness.engine.loadState.value).toBe('error');
    });
  });
});
