import type { DBSchema, IDBPDatabase } from 'idb';
import type { ComputedRef } from 'vue';
import type { z } from 'zod';
import type { FilterPreferences } from '../../shared/types/api';
import type {
  articleSnapshotSchema,
  favoriteRecordSchema,
  historyRecordSchema,
  queueRecordSchema,
  seenRecordSchema,
  sessionRecordSchema,
  storedPreferencesSchema,
} from '../validation/storage';

export type ArticleSnapshot = z.infer<typeof articleSnapshotSchema>;
export type SessionRecord = z.infer<typeof sessionRecordSchema>;
export type QueueRecord = z.infer<typeof queueRecordSchema>;
export type SeenRecord = z.infer<typeof seenRecordSchema>;
export type HistoryRecord = z.infer<typeof historyRecordSchema>;
export type FavoriteRecord = z.infer<typeof favoriteRecordSchema>;
export type StoredPreferences = z.infer<typeof storedPreferencesSchema>;

// IndexedDB database `veyro`, version 1. The values are those written by the app; reads are validated
// again (app/validation/storage.ts), since the data outlives the code that wrote it.
export interface VeyroDbSchema extends DBSchema {
  // A single record, under the key `current`.
  session: { key: string; value: SessionRecord };
  queue: { key: string; value: QueueRecord; indexes: { rank: number } };
  seen: { key: string; value: SeenRecord; indexes: { publishedAt: number } };
  history: { key: string; value: HistoryRecord; indexes: { viewedAt: number } };
  favorites: { key: string; value: FavoriteRecord; indexes: { addedAt: number } };
}

export type VeyroDatabase = IDBPDatabase<VeyroDbSchema>;

// The preferences shared by every component (PREF-01).
export interface PreferencesHandle {
  readonly preferences: ComputedRef<FilterPreferences>;
  // Writes to localStorage; throws when the browser refuses the write (quota). Not bound to the handle.
  readonly setPreferences: (next: FilterPreferences) => void;
  // False when the browser refuses localStorage: the preferences then last for the visit.
  readonly persistent: boolean;
}
