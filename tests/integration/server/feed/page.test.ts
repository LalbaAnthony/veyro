import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { articles } from '../../../../server/db/schema';
import { FEED_PAGE_SIZE, readFeedPage } from '../../../../server/feed/page';
import { bytesToBase64url } from '../../../../shared/text/base64url';
import type { FeedRequest, FeedResponse, FilterPreferences } from '../../../../shared/types/api';
import { insertArticles } from '../../support/articles';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
const { db } = connection;
const NOW = new Date('2026-12-11T00:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const NO_PREFERENCES: FilterPreferences = { disabledSources: [], disabledLanguages: [], disabledThemes: [], excludedKeywords: [] };

afterAll(() => connection.close());
beforeEach(() => resetTestDatabase(db));

// A session seed, distinct for each number.
function seed(number: number): string {
  const bytes = new Uint8Array(16);
  bytes[0] = number % 256;
  bytes[1] = Math.floor(number / 256);
  return bytesToBase64url(bytes);
}

function session(overrides: Partial<FeedRequest> = {}): FeedRequest {
  return { session: { seed: seed(1), asOf: NOW.toISOString() }, cursor: null, preferences: NO_PREFERENCES, exclude: [], ...overrides };
}

function hoursAgo(hours: number): Date {
  return new Date(NOW.getTime() - hours * HOUR);
}

// Reads a session from its cursor to its end.
async function readSession(request: FeedRequest): Promise<FeedResponse[]> {
  const pages: FeedResponse[] = [];
  let cursor = request.cursor;
  for (;;) {
    const page = await readFeedPage(db, { ...request, cursor }, NOW);
    pages.push(page);
    if (page.nextCursor === null) {
      return pages;
    }
    if (pages.length > 20) {
      throw new Error('The session does not end.');
    }
    cursor = page.nextCursor;
  }
}

function idsOf(pages: readonly FeedResponse[]): string[] {
  return pages.flatMap((page) => page.articles.map((article) => article.id));
}

// Articles of the recent window, from 1 to 71 hours old (phase 1), then older articles, newest first,
// from 73 hours old (phase 2).
async function insertRecentAndOlder(recentCount: number, olderCount: number) {
  const recent = await insertArticles(
    db,
    Array.from({ length: recentCount }, (_, index) => ({ sourceId: 'hacker-news', publishedAt: hoursAgo(1 + (index * 70) / recentCount) })),
  );
  const older = await insertArticles(
    db,
    Array.from({ length: olderCount }, (_, index) => ({ sourceId: 'lobsters', publishedAt: hoursAgo(73 + index * 5) })),
  );
  return { recent, older };
}

describe('readFeedPage', () => {
  it('returns the fields of each article (ART-01)', async () => {
    const [id] = await insertArticles(db, [{ sourceId: 'linuxfr', title: 'Sortie de Linux 7.0', excerpt: 'Le noyau…', publishedAt: new Date('2026-12-10T08:30:00.123Z') }]);

    const page = await readFeedPage(db, session(), NOW);

    expect(page).toMatchObject({
      asOf: NOW.toISOString(),
      articles: [{ id, discussionUrl: null, sourceId: 'linuxfr', title: 'Sortie de Linux 7.0', excerpt: 'Le noyau…', publishedAt: '2026-12-10T08:30:00.123Z' }],
      nextCursor: null,
    });
    expect(page.articles[0]?.url).toMatch(/^https:\/\/example\.com\/articles\/\d+$/);
  });

  it('pages through a session without duplicates or gaps (FEED-04, FEED-05)', async () => {
    const { recent, older } = await insertRecentAndOlder(70, 60);

    const pages = await readSession(session());

    expect(pages.map((page) => page.articles.length)).toEqual([FEED_PAGE_SIZE, FEED_PAGE_SIZE, 30]);
    const ids = idsOf(pages);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.toSorted()).toEqual([...recent, ...older].toSorted());
  });

  it('fills a page with phase 2, newest first, as soon as phase 1 runs out (FEED-05)', async () => {
    const { recent, older } = await insertRecentAndOlder(70, 60);

    const [, second] = await readSession(session());
    const secondIds = second?.articles.map((article) => article.id) ?? [];

    expect(secondIds.slice(0, 20).every((id) => recent.includes(id))).toBe(true);
    expect(secondIds.slice(20)).toEqual(older.slice(0, 30));
    expect(idsOf(await readSession(session())).slice(70)).toEqual(older);
  });

  it('starts phase 2 on the next page when phase 1 fills a page exactly (FEED-05)', async () => {
    const { older } = await insertRecentAndOlder(FEED_PAGE_SIZE, 10);

    const pages = await readSession(session());

    expect(pages.map((page) => page.articles.length)).toEqual([FEED_PAGE_SIZE, 10]);
    expect(idsOf(pages).slice(FEED_PAGE_SIZE)).toEqual(older);
  });

  it('ends a session with a partial page and no cursor (FEED-12)', async () => {
    expect(await readFeedPage(db, session(), NOW)).toEqual({ asOf: NOW.toISOString(), articles: [], nextCursor: null });

    await insertRecentAndOlder(FEED_PAGE_SIZE, 0);

    const pages = await readSession(session());
    expect(pages).toHaveLength(1);
    expect(pages[0]?.articles).toHaveLength(FEED_PAGE_SIZE);
  });

  it('keeps the same order for a given seed and reference time (FEED-04)', async () => {
    await insertRecentAndOlder(70, 10);

    const first = idsOf(await readSession(session()));
    const again = idsOf(await readSession(session()));
    const otherSeed = idsOf(await readSession(session({ session: { seed: seed(2), asOf: NOW.toISOString() } })));

    expect(again).toEqual(first);
    expect(otherSeed).not.toEqual(first);
    expect(otherSeed.toSorted()).toEqual(first.toSorted());
  });

  it('keeps the order of the session when the preferences change between two pages (FEED-15)', async () => {
    await insertArticles(db, Array.from({ length: 40 }, (_, index) => ({ sourceId: 'hacker-news', publishedAt: hoursAgo(1 + index) })));
    const devCommunity = new Set(
      await insertArticles(db, Array.from({ length: 40 }, (_, index) => ({ sourceId: 'dev-community', publishedAt: hoursAgo(1.5 + index) }))),
    );
    const full = idsOf(await readSession(session()));

    const first = await readFeedPage(db, session(), NOW);
    const rest = await readSession(session({ cursor: first.nextCursor, preferences: { ...NO_PREFERENCES, disabledSources: ['dev-community'] } }));

    expect([...idsOf([first]), ...idsOf(rest)]).toEqual([...full.slice(0, FEED_PAGE_SIZE), ...full.slice(FEED_PAGE_SIZE).filter((id) => !devCommunity.has(id))]);
  });

  it('causes neither duplicates nor gaps when articles are purged between two pages', async () => {
    await insertRecentAndOlder(70, 60);
    const full = idsOf(await readSession(session()));
    const first = await readFeedPage(db, session(), NOW);

    // One article already served and one still to come disappear.
    const upcoming = full.slice(60, 61);
    await db.delete(articles).where(inArray(articles.id, [...full.slice(0, 1), ...upcoming]));

    expect(idsOf(await readSession(session({ cursor: first.nextCursor })))).toEqual(full.slice(FEED_PAGE_SIZE).filter((id) => !upcoming.includes(id)));
  });

  it('favors recent articles with a 24-hour half-life (FEED-04)', async () => {
    // Ages of 1, 25 and 49 hours: weights 1, 1/2 and 1/4 relative to the first group. An article
    // comes before another with probability w1 / (w1 + w2): 2/3 for a day apart, 4/5 for two days.
    const fresh = await insertArticles(db, Array.from({ length: 30 }, () => ({ sourceId: 'hacker-news', publishedAt: hoursAgo(1) })));
    const dayOld = await insertArticles(db, Array.from({ length: 30 }, () => ({ sourceId: 'hacker-news', publishedAt: hoursAgo(25) })));
    const twoDaysOld = await insertArticles(db, Array.from({ length: 30 }, () => ({ sourceId: 'hacker-news', publishedAt: hoursAgo(49) })));
    const pairs = { freshFirst: 0, freshBeforeTwoDays: 0, dayBeforeTwoDays: 0, total: 0 };

    for (let number = 1; number <= 60; number += 1) {
      const order = idsOf(await readSession(session({ session: { seed: seed(number), asOf: NOW.toISOString() } })));
      const position = new Map(order.map((id, index) => [id, index]));
      const before = (left: string, right: string) => ((position.get(left) ?? Infinity) < (position.get(right) ?? Infinity) ? 1 : 0);
      for (let left = 0; left < 30; left += 1) {
        for (let right = 0; right < 30; right += 1) {
          pairs.freshFirst += before(fresh[left] ?? '', dayOld[right] ?? '');
          pairs.freshBeforeTwoDays += before(fresh[left] ?? '', twoDaysOld[right] ?? '');
          pairs.dayBeforeTwoDays += before(dayOld[left] ?? '', twoDaysOld[right] ?? '');
          pairs.total += 1;
        }
      }
    }

    expect(Math.abs(pairs.freshFirst / pairs.total - 2 / 3)).toBeLessThan(0.04);
    expect(Math.abs(pairs.freshBeforeTwoDays / pairs.total - 4 / 5)).toBeLessThan(0.04);
    expect(Math.abs(pairs.dayBeforeTwoDays / pairs.total - 2 / 3)).toBeLessThan(0.04);
  });

  it('leaves out the articles of `exclude` (FEED-07)', async () => {
    const { recent, older } = await insertRecentAndOlder(10, 5);

    const ids = idsOf(await readSession(session({ exclude: recent.slice(0, 2) })));

    expect(ids.toSorted()).toEqual([...recent.slice(2), ...older].toSorted());
  });

  it('leaves out the articles collected after the reference time (FEED-03)', async () => {
    const [kept] = await insertArticles(db, [{ sourceId: 'hacker-news', publishedAt: hoursAgo(2) }]);
    await insertArticles(db, [{ sourceId: 'hacker-news', publishedAt: hoursAgo(1), collectedAt: new Date(NOW.getTime() + 1000) }]);

    expect(idsOf(await readSession(session()))).toEqual([kept]);
  });

  it('sets the reference time on the first request of a session (FEED-03)', async () => {
    const [kept] = await insertArticles(db, [{ sourceId: 'hacker-news', publishedAt: hoursAgo(2) }]);
    await insertArticles(db, [{ sourceId: 'hacker-news', publishedAt: hoursAgo(1), collectedAt: new Date(NOW.getTime() + 1000) }]);

    const page = await readFeedPage(db, session({ session: { seed: seed(1), asOf: null } }), NOW);

    expect(page.asOf).toBe(NOW.toISOString());
    expect(idsOf([page])).toEqual([kept]);
  });

  it('serves only the articles visible under the preferences, in both phases (FEED-06, PREF-06)', async () => {
    const [visibleRecent, visibleOlder] = await insertArticles(db, [
      // Dev and news: still visible with dev disabled.
      { sourceId: 'hacker-news', title: 'Kept in phase 1', publishedAt: hoursAgo(1) },
      { sourceId: 'techcrunch', title: 'Trust and safety', publishedAt: hoursAgo(100) },
    ]);
    await insertArticles(db, [
      { sourceId: 'lobsters', title: 'Dev only', publishedAt: hoursAgo(2) },
      { sourceId: 'lobsters', title: 'Dev only, older', publishedAt: hoursAgo(101) },
      { sourceId: 'journal-du-hacker', title: 'En français', publishedAt: hoursAgo(3) },
      { sourceId: 'ars-technica', title: 'Disabled source', publishedAt: hoursAgo(102) },
      { sourceId: 'techcrunch', title: 'Rust 2.0 released', publishedAt: hoursAgo(4) },
      { sourceId: 'techcrunch', title: 'Weekly digest', excerpt: 'Also: why Rust won', publishedAt: hoursAgo(103) },
    ]);
    const preferences: FilterPreferences = {
      disabledSources: ['ars-technica', 'no-such-source'],
      disabledLanguages: ['fr', 'xx'],
      disabledThemes: ['dev', 'no-such-theme'],
      excludedKeywords: ['RUST', 'rust'],
    };

    expect(idsOf(await readSession(session({ preferences })))).toEqual([visibleRecent, visibleOlder]);
  });

  it('never serves the articles of a source removed from the catalog (SRC-06)', async () => {
    const [kept, removed] = await insertArticles(db, [
      { sourceId: 'hacker-news', publishedAt: hoursAgo(1) },
      { sourceId: 'hacker-news', publishedAt: hoursAgo(2) },
    ]);
    await db
      .update(articles)
      .set({ sourceId: 'removed-source' })
      .where(eq(articles.id, removed ?? ''));

    expect(idsOf(await readSession(session()))).toEqual([kept]);
  });

  it('returns an empty page when no source is visible (FEED-14)', async () => {
    await insertRecentAndOlder(5, 5);

    const page = await readFeedPage(db, session({ preferences: { ...NO_PREFERENCES, disabledLanguages: ['fr', 'en'] } }), NOW);

    expect(page).toEqual({ asOf: NOW.toISOString(), articles: [], nextCursor: null });
  });

  it('rejects an unreadable cursor', async () => {
    const unknownVersion = bytesToBase64url(new TextEncoder().encode('{"v":2,"phase":1,"key":0,"id":"q3Xk2v8mHn1pW0aZbC4dEf"}'));

    for (const cursor of ['not a cursor', 'bm90IGpzb24', unknownVersion]) {
      await expect(readFeedPage(db, session({ cursor }), NOW)).rejects.toMatchObject({ status: 400, code: 'invalid_cursor' });
    }
  });
});

describe('popularity levels (ART-09, FEED-17)', () => {
  function levelsById(pages: readonly FeedResponse[]): Map<string, number | null> {
    return new Map(pages.flatMap((page) => page.articles.map((article) => [article.id, article.popularity] as const)));
  }

  it('gives each article the level of its popularity within its source, in both phases', async () => {
    // Ten Hacker News articles, popularity 1 to 10, alternately in phase 1 and in phase 2.
    const hn = await insertArticles(
      db,
      Array.from({ length: 10 }, (_, index) => ({
        sourceId: 'hacker-news' as const,
        publishedAt: index % 2 === 0 ? hoursAgo(1 + index) : hoursAgo(80 + index),
        popularity: index + 1,
      })),
    );
    // Higher values in another source do not move the ranks of Hacker News.
    await insertArticles(db, Array.from({ length: 10 }, (_, index) => ({ sourceId: 'lobsters' as const, publishedAt: hoursAgo(2 + index), popularity: 1000 + index })));

    const levels = levelsById(await readSession(session()));

    expect(hn.map((id) => levels.get(id))).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 3, 3]);
  });

  it('has no level without a popularity, nor in a source with fewer than 10 articles with one', async () => {
    await insertArticles(db, Array.from({ length: 10 }, (_, index) => ({ sourceId: 'hacker-news' as const, publishedAt: hoursAgo(1 + index), popularity: index })));
    const [withoutPopularity] = await insertArticles(db, [{ sourceId: 'hacker-news', publishedAt: hoursAgo(20) }]);
    const lobsters = await insertArticles(db, Array.from({ length: 9 }, (_, index) => ({ sourceId: 'lobsters' as const, publishedAt: hoursAgo(1 + index), popularity: index })));
    const [linuxfr] = await insertArticles(db, [{ sourceId: 'linuxfr', publishedAt: hoursAgo(3) }]);

    const levels = levelsById(await readSession(session()));

    expect(levels.get(withoutPopularity ?? '')).toBeNull();
    expect(lobsters.map((id) => levels.get(id))).toEqual(lobsters.map(() => null));
    expect(levels.get(linuxfr ?? '')).toBeNull();
  });

  it('ranks an article among every article of its source, seen and hidden ones included', async () => {
    const hn = await insertArticles(db, Array.from({ length: 10 }, (_, index) => ({ sourceId: 'hacker-news' as const, publishedAt: hoursAgo(1 + index), popularity: index })));
    const top = hn.at(-1) ?? '';

    const page = await readFeedPage(
      db,
      session({ exclude: hn.slice(0, 5), preferences: { ...NO_PREFERENCES, excludedKeywords: ['Article'] } }),
      NOW,
    );
    const visible = await readFeedPage(db, session({ exclude: hn.slice(0, 9) }), NOW);

    expect(page.articles).toEqual([]);
    expect(visible.articles.map((article) => [article.id, article.popularity])).toEqual([[top, 3]]);
  });
});
