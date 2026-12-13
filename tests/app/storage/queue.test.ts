import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RESERVE_CAPACITY } from '../../../app/storage/bounds';
import { appendToQueue, readQueue, readQueuedArticles, removeFromQueue, replaceQueue } from '../../../app/storage/queue';
import type { VeyroDatabase } from '../../../app/types/storage';
import { deleteTestDatabase, openRawDatabase, openTestDatabase, testFeedArticle } from './support';

function numbered(from: number, count: number) {
  return Array.from({ length: count }, (_, index) => testFeedArticle(from + index));
}

describe('reserve (FEED-02, NFR-04)', () => {
  let database: VeyroDatabase;

  beforeEach(async () => {
    database = await openTestDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await deleteTestDatabase(database);
  });

  it('replaces the reserve of the previous session, in session order (FEED-03)', async () => {
    await replaceQueue(database, numbered(1, 3));
    await replaceQueue(database, [testFeedArticle(9), testFeedArticle(7)]);

    const queue = await readQueue(database);
    expect(queue.map((record) => record.id)).toEqual([testFeedArticle(9).id, testFeedArticle(7).id]);
    expect(queue.map((record) => record.rank)).toEqual([0, 1]);
  });

  it('reads the articles of the reserve in session order, without their rank (FEED-02)', async () => {
    await replaceQueue(database, [testFeedArticle(9), testFeedArticle(7)]);

    expect(await readQueuedArticles(database)).toEqual([testFeedArticle(9), testFeedArticle(7)]);
  });

  it('keeps at most 200 articles, the first ones of the session (NFR-04)', async () => {
    expect(await replaceQueue(database, numbered(1, RESERVE_CAPACITY + 10))).toBe(RESERVE_CAPACITY);

    const queue = await readQueue(database);
    expect(queue).toHaveLength(RESERVE_CAPACITY);
    expect(queue.at(-1)?.id).toBe(testFeedArticle(RESERVE_CAPACITY).id);
  });

  it('appends a following page after the last article, up to 200 (NFR-04)', async () => {
    await replaceQueue(database, numbered(1, 150));
    await removeFromQueue(database, testFeedArticle(10).id);

    expect(await appendToQueue(database, numbered(151, 60))).toBe(RESERVE_CAPACITY - 149);

    const queue = await readQueue(database);
    expect(queue).toHaveLength(RESERVE_CAPACITY);
    expect(queue.at(148)).toMatchObject({ id: testFeedArticle(150).id, rank: 149 });
    expect(queue.at(149)).toMatchObject({ id: testFeedArticle(151).id, rank: 150 });
    expect(queue.at(-1)?.id).toBe(testFeedArticle(201).id);
  });

  it('keeps the rank of an article already in the reserve (FEED-02)', async () => {
    await replaceQueue(database, numbered(1, 2));

    expect(await appendToQueue(database, [testFeedArticle(1), testFeedArticle(3)])).toBe(1);

    const queue = await readQueue(database);
    expect(queue.map((record) => [record.id, record.rank])).toEqual([
      [testFeedArticle(1).id, 0],
      [testFeedArticle(2).id, 1],
      [testFeedArticle(3).id, 2],
    ]);
  });

  it('keeps the popularity of the articles of the reserve (FEED-17)', async () => {
    const articles = [testFeedArticle(1, { popularity: 3 }), testFeedArticle(2, { popularity: 1 }), testFeedArticle(3)];
    await replaceQueue(database, articles);

    expect(await readQueuedArticles(database)).toEqual(articles);
  });

  it('reads a record without popularity, or with an unreadable one, as an article without popularity (FEED-17)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { popularity: _dropped, ...stored } = testFeedArticle(1);
    const raw = await openRawDatabase();
    await raw.put('queue', { ...stored, rank: 0 });
    await raw.put('queue', { ...testFeedArticle(2), popularity: 7, rank: 1 });
    raw.close();

    expect(await readQueuedArticles(database)).toEqual([testFeedArticle(1), testFeedArticle(2)]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('discards a corrupted record with a warning (P-01)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await replaceQueue(database, numbered(1, 2));
    const raw = await openRawDatabase();
    await raw.put('queue', { id: 'broken', rank: 5, title: 42 });
    raw.close();

    const queue = await readQueue(database);
    expect(queue.map((record) => record.id)).toEqual([testFeedArticle(1).id, testFeedArticle(2).id]);
    expect(warn).toHaveBeenCalledOnce();
  });
});
