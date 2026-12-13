import type { FeedArticleDto } from '../../shared/types/api';
import type { QueueRecord, VeyroDatabase } from '../types/storage';
import { parseStoredRecord, queueRecordSchema } from '../validation/storage';
import { RESERVE_CAPACITY } from './bounds';

// The reserve: the articles of the session not seen yet, in session order (FEED-02, NFR-04).

// In rank order.
export async function readQueue(database: VeyroDatabase): Promise<QueueRecord[]> {
  const records = await database.getAllFromIndex('queue', 'rank');
  return records.flatMap((raw) => parseStoredRecord(queueRecordSchema, raw, 'queue') ?? []);
}

// The articles of the reserve in rank order, without their rank, which the history and the favorites
// must not copy.
export async function readQueuedArticles(database: VeyroDatabase): Promise<FeedArticleDto[]> {
  return (await readQueue(database)).map((record) => ({
    id: record.id,
    url: record.url,
    discussionUrl: record.discussionUrl,
    sourceId: record.sourceId,
    title: record.title,
    excerpt: record.excerpt,
    publishedAt: record.publishedAt,
    popularity: record.popularity,
  }));
}

// Starts the reserve of a new session (FEED-03). Keeps the first articles up to the capacity and
// returns how many were stored.
export async function replaceQueue(database: VeyroDatabase, articles: readonly FeedArticleDto[]): Promise<number> {
  const transaction = database.transaction('queue', 'readwrite');
  const kept = articles.slice(0, RESERVE_CAPACITY);
  await transaction.store.clear();
  await Promise.all(kept.map((article, rank) => transaction.store.put({ ...article, rank })));
  await transaction.done;
  return kept.length;
}

// Adds the articles of a following page after the last one, up to the capacity. An article already
// in the reserve keeps its rank. Returns how many were added.
export async function appendToQueue(database: VeyroDatabase, articles: readonly FeedArticleDto[]): Promise<number> {
  const transaction = database.transaction('queue', 'readwrite');
  const rankIndex = transaction.store.index('rank');
  const count = await rankIndex.count();
  const last = await rankIndex.openCursor(null, 'prev');
  let nextRank = last === null ? 0 : last.value.rank + 1;
  let added = 0;
  for (const article of articles) {
    if (count + added >= RESERVE_CAPACITY) {
      break;
    }
    if ((await transaction.store.getKey(article.id)) === undefined) {
      await transaction.store.add({ ...article, rank: nextRank });
      nextRank += 1;
      added += 1;
    }
  }
  await transaction.done;
  return added;
}

export async function removeFromQueue(database: VeyroDatabase, id: string): Promise<void> {
  await database.delete('queue', id);
}
