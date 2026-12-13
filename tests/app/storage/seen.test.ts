import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HISTORY_CAPACITY } from '../../../app/storage/bounds';
import { clearHistory, readHistory } from '../../../app/storage/history';
import { readQueue, replaceQueue } from '../../../app/storage/queue';
import { markArticleSeen, pruneSeen, readSeenPublishedSince } from '../../../app/storage/seen';
import { toSnapshot } from '../../../app/storage/snapshot';
import type { VeyroDatabase } from '../../../app/types/storage';
import { DAY_MS, deleteTestDatabase, HOUR_MS, openRawDatabase, openTestDatabase, referenceTime, testArticle, testFeedArticle } from './support';

describe('seen articles and history (FEED-08, HIST-01 to HIST-07)', () => {
  let database: VeyroDatabase;

  beforeEach(async () => {
    database = await openTestDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await deleteTestDatabase(database);
  });

  it('records a seen article in the seen articles and the history, and removes it from the reserve (FEED-08)', async () => {
    await replaceQueue(database, [testFeedArticle(1), testFeedArticle(2)]);

    await markArticleSeen(database, toSnapshot(testArticle(1)), referenceTime());

    expect((await readQueue(database)).map((record) => record.id)).toEqual([testArticle(2).id]);
    expect(await readSeenPublishedSince(database, 0)).toEqual([
      { id: testArticle(1).id, publishedAt: Date.parse(testArticle(1).publishedAt), seenAt: referenceTime() },
    ]);
    expect(await readHistory(database)).toEqual([
      { ...testArticle(1), sourceName: 'Lobsters', viewedAt: referenceTime() },
    ]);
  });

  it('lists the history from the most recently seen, an article seen again moving to the top without duplicate (HIST-01, HIST-02)', async () => {
    await markArticleSeen(database, toSnapshot(testArticle(1)), referenceTime());
    await markArticleSeen(database, toSnapshot(testArticle(2)), referenceTime(1000));
    await markArticleSeen(database, toSnapshot(testArticle(1)), referenceTime(2000));

    const history = await readHistory(database);
    expect(history.map((entry) => [entry.id, entry.viewedAt])).toEqual([
      [testArticle(1).id, referenceTime(2000)],
      [testArticle(2).id, referenceTime(1000)],
    ]);
  });

  it('keeps at most 500 history entries, deleting the oldest (HIST-03)', async () => {
    for (let n = 1; n <= HISTORY_CAPACITY + 2; n += 1) {
      await markArticleSeen(database, toSnapshot(testArticle(n)), referenceTime(n));
    }

    const history = await readHistory(database);
    expect(history).toHaveLength(HISTORY_CAPACITY);
    expect(history.at(0)?.id).toBe(testArticle(HISTORY_CAPACITY + 2).id);
    expect(history.at(-1)?.id).toBe(testArticle(3).id);
    expect(await readSeenPublishedSince(database, 0)).toHaveLength(HISTORY_CAPACITY + 2);
  });

  it('keeps the seen articles when the history is cleared (HIST-04)', async () => {
    await markArticleSeen(database, toSnapshot(testArticle(1)), referenceTime());

    await clearHistory(database);

    expect(await readHistory(database)).toEqual([]);
    expect(await readSeenPublishedSince(database, 0)).toHaveLength(1);
  });

  it('keeps a readable copy of an article whose source left the catalog (HIST-06, SRC-06)', async () => {
    await markArticleSeen(database, toSnapshot(testArticle(1, { sourceId: 'removed-source' })), referenceTime());

    expect((await readHistory(database)).at(0)).toMatchObject({ sourceId: 'removed-source', sourceName: 'removed-source' });
  });

  it('reads the seen articles published since a date, such as the recent window (PREF-07)', async () => {
    for (const n of [1, 50, 80]) {
      await markArticleSeen(database, toSnapshot(testArticle(n)), referenceTime());
    }

    const recent = await readSeenPublishedSince(database, referenceTime(-72 * HOUR_MS));
    expect(recent.map((record) => record.id).sort()).toEqual([testArticle(1).id, testArticle(50).id]);
  });

  it('forgets the seen articles published more than 90 days ago (NFR-04)', async () => {
    const old = testArticle(1, { publishedAt: new Date(referenceTime(-91 * DAY_MS)).toISOString() });
    const recent = testArticle(2, { publishedAt: new Date(referenceTime(-89 * DAY_MS)).toISOString() });
    await markArticleSeen(database, toSnapshot(old), referenceTime());
    await markArticleSeen(database, toSnapshot(recent), referenceTime());

    expect(await pruneSeen(database, referenceTime())).toBe(1);

    expect((await readSeenPublishedSince(database, 0)).map((record) => record.id)).toEqual([recent.id]);
  });

  it('discards corrupted seen and history records with a warning (P-01)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await markArticleSeen(database, toSnapshot(testArticle(1)), referenceTime());
    const raw = await openRawDatabase();
    await raw.put('seen', { id: 'broken', publishedAt: 'yesterday', seenAt: 1 });
    await raw.put('history', { id: 'broken', viewedAt: referenceTime(1000) });
    raw.close();

    expect((await readHistory(database)).map((entry) => entry.id)).toEqual([testArticle(1).id]);
    expect((await readSeenPublishedSince(database, 0)).map((record) => record.id)).toEqual([testArticle(1).id]);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
