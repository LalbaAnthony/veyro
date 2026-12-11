import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RESERVE_CAPACITY } from '../../../app/storage/bounds';
import { appendToQueue, readQueue, readQueuedArticles, removeFromQueue, replaceQueue } from '../../../app/storage/queue';
import type { VeyroDatabase } from '../../../app/types/storage';
import { deleteTestDatabase, openRawDatabase, openTestDatabase, testArticle } from './support';

function numbered(from: number, count: number) {
  return Array.from({ length: count }, (_, index) => testArticle(from + index));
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
    await replaceQueue(database, [testArticle(9), testArticle(7)]);

    const queue = await readQueue(database);
    expect(queue.map((record) => record.id)).toEqual([testArticle(9).id, testArticle(7).id]);
    expect(queue.map((record) => record.rank)).toEqual([0, 1]);
  });

  it('reads the articles of the reserve in session order, without their rank (FEED-02)', async () => {
    await replaceQueue(database, [testArticle(9), testArticle(7)]);

    expect(await readQueuedArticles(database)).toEqual([testArticle(9), testArticle(7)]);
  });

  it('keeps at most 200 articles, the first ones of the session (NFR-04)', async () => {
    expect(await replaceQueue(database, numbered(1, RESERVE_CAPACITY + 10))).toBe(RESERVE_CAPACITY);

    const queue = await readQueue(database);
    expect(queue).toHaveLength(RESERVE_CAPACITY);
    expect(queue.at(-1)?.id).toBe(testArticle(RESERVE_CAPACITY).id);
  });

  it('appends a following page after the last article, up to 200 (NFR-04)', async () => {
    await replaceQueue(database, numbered(1, 150));
    await removeFromQueue(database, testArticle(10).id);

    expect(await appendToQueue(database, numbered(151, 60))).toBe(RESERVE_CAPACITY - 149);

    const queue = await readQueue(database);
    expect(queue).toHaveLength(RESERVE_CAPACITY);
    expect(queue.at(148)).toMatchObject({ id: testArticle(150).id, rank: 149 });
    expect(queue.at(149)).toMatchObject({ id: testArticle(151).id, rank: 150 });
    expect(queue.at(-1)?.id).toBe(testArticle(201).id);
  });

  it('keeps the rank of an article already in the reserve (FEED-02)', async () => {
    await replaceQueue(database, numbered(1, 2));

    expect(await appendToQueue(database, [testArticle(1), testArticle(3)])).toBe(1);

    const queue = await readQueue(database);
    expect(queue.map((record) => [record.id, record.rank])).toEqual([
      [testArticle(1).id, 0],
      [testArticle(2).id, 1],
      [testArticle(3).id, 2],
    ]);
  });

  it('discards a corrupted record with a warning (P-01)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await replaceQueue(database, numbered(1, 2));
    const raw = await openRawDatabase();
    await raw.put('queue', { id: 'broken', rank: 5, title: 42 });
    raw.close();

    const queue = await readQueue(database);
    expect(queue.map((record) => record.id)).toEqual([testArticle(1).id, testArticle(2).id]);
    expect(warn).toHaveBeenCalledOnce();
  });
});
