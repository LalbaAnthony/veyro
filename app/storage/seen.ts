import type { ArticleSnapshot, SeenRecord, VeyroDatabase } from '../types/storage';
import { parseStoredRecord, seenRecordSchema } from '../validation/storage';
import { HISTORY_CAPACITY, SEEN_RETENTION_MS } from './bounds';

// Seen articles (FEED-07, FEED-08): never offered again by the feed, kept 90 days after their
// publication (NFR-04). No action of the app clears them (HIST-07).

// Records an article as seen at `now`: in the seen articles, at the top of the history, and out of
// the reserve, in a single transaction (FEED-08, ART-06). An article seen again moves back to the top
// of the history without appearing twice (HIST-02); beyond the capacity, the oldest entries of the
// history are deleted (HIST-03).
export async function markArticleSeen(database: VeyroDatabase, article: ArticleSnapshot, now: number): Promise<void> {
  const transaction = database.transaction(['seen', 'history', 'queue'], 'readwrite');
  const history = transaction.objectStore('history');
  await transaction.objectStore('seen').put({ id: article.id, publishedAt: Date.parse(article.publishedAt), seenAt: now });
  await history.put({ ...article, viewedAt: now });
  await transaction.objectStore('queue').delete(article.id);

  let excess = (await history.count()) - HISTORY_CAPACITY;
  let oldest = excess > 0 ? await history.index('viewedAt').openCursor() : null;
  while (oldest !== null && excess > 0) {
    await oldest.delete();
    excess -= 1;
    oldest = await oldest.continue();
  }
  await transaction.done;
}

// The seen articles published at `since` or later, such as those of the recent window sent with a
// feed request (PREF-07).
export async function readSeenPublishedSince(database: VeyroDatabase, since: number): Promise<SeenRecord[]> {
  const records = await database.getAllFromIndex('seen', 'publishedAt', IDBKeyRange.lowerBound(since));
  return records.flatMap((raw) => parseStoredRecord(seenRecordSchema, raw, 'seen') ?? []);
}

// Deletes the seen articles published more than 90 days before `now`. Returns how many were deleted.
export async function pruneSeen(database: VeyroDatabase, now: number): Promise<number> {
  const transaction = database.transaction('seen', 'readwrite');
  let deleted = 0;
  let cursor = await transaction.store
    .index('publishedAt')
    .openCursor(IDBKeyRange.upperBound(now - SEEN_RETENTION_MS, true));
  while (cursor !== null) {
    await cursor.delete();
    deleted += 1;
    cursor = await cursor.continue();
  }
  await transaction.done;
  return deleted;
}
