import type { HistoryRecord, VeyroDatabase } from '../types/storage';
import { historyRecordSchema, parseStoredRecord } from '../validation/storage';

// The history: local copies of the seen articles (HIST-01, HIST-06). Entries are added by
// markArticleSeen (seen.ts), which also bounds it.

// From the most recently seen to the oldest (HIST-01).
export async function readHistory(database: VeyroDatabase): Promise<HistoryRecord[]> {
  const records = await database.getAllFromIndex('history', 'viewedAt');
  return records.reverse().flatMap((raw) => parseStoredRecord(historyRecordSchema, raw, 'history') ?? []);
}

// Clear all (HIST-04): the seen articles are kept, so they do not come back in the feed.
export async function clearHistory(database: VeyroDatabase): Promise<void> {
  await database.clear('history');
}
