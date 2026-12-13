import { z } from 'zod';
import {
  articleDtoSchema,
  articleIdSchema,
  feedArticleDtoSchema,
  filterPreferencesSchema,
  popularityLevelSchema,
  seedSchema,
} from '../../shared/validation/api';
import type { AppLocale } from '../types/locale';
import type { StoredPreferences } from '../types/storage';

// Data kept in the browser (docs/architecture.md, "Local storage"): every read goes through here. An
// invalid record is discarded and reported with console.warn.

// Times of the client, in milliseconds since the epoch: indexed and compared as numbers.
const epochMillisecondsSchema = z.number().int().nonnegative();

// An ArticleDto with the name of its source, readable after the source leaves the catalog (SRC-06).
export const articleSnapshotSchema = articleDtoSchema.extend({ sourceName: z.string().min(1) });

export const sessionRecordSchema = z.object({
  seed: seedSchema,
  asOf: z.iso.datetime().nullable(),
  cursor: z.string().nullable(),
  exhausted: z.boolean(),
});

// An article of the reserve, with its rank in the session. A popularity missing, as in a reserve
// stored before FEED-17, or unreadable, reads as none.
export const queueRecordSchema = feedArticleDtoSchema.extend({
  popularity: popularityLevelSchema.nullable().catch(null),
  rank: z.number().int().nonnegative(),
});

export const seenRecordSchema = z.object({
  id: articleIdSchema,
  publishedAt: epochMillisecondsSchema,
  seenAt: epochMillisecondsSchema,
});

export const historyRecordSchema = articleSnapshotSchema.extend({ viewedAt: epochMillisecondsSchema });

export const favoriteRecordSchema = articleSnapshotSchema.extend({ addedAt: epochMillisecondsSchema });

export const storedPreferencesSchema = filterPreferencesSchema.extend({ version: z.literal(1) });

// Returns the record, or null after a warning when it is invalid: the caller skips it.
export function parseStoredRecord<T>(schema: z.ZodType<T>, raw: unknown, store: string): T | null {
  const result = schema.safeParse(raw);
  if (result.success) {
    return result.data;
  }
  console.warn(`Discarded an invalid record of the ${store} store:\n${z.prettifyError(result.error)}`);
  return null;
}

// localStorage, or null when the browser refuses access to it (storage disabled for the site).
export function browserLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch (error) {
    if (error instanceof DOMException) {
      console.warn(`Local storage is unavailable: ${error.message}`);
      return null;
    }
    throw error;
  }
}

// The JSON value of a localStorage entry: absent when the entry does not exist, invalid when it does
// not parse or does not match the schema, after a warning.
function readJsonItem<T>(storage: Storage, key: string, schema: z.ZodType<T>): T | null {
  const raw = storage.getItem(key);
  if (raw === null) {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.warn(`Discarded the localStorage entry ${key}: it is not JSON.`);
      return null;
    }
    throw error;
  }
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }
  console.warn(`Discarded the localStorage entry ${key}:\n${z.prettifyError(result.error)}`);
  return null;
}

// Null when absent or invalid: the caller falls back to the defaults.
export function readStoredPreferences(storage: Storage, key: string): StoredPreferences | null {
  return readJsonItem(storage, key, storedPreferencesSchema);
}

// Null when absent or invalid.
export function readStoredFlag(storage: Storage, key: string): boolean | null {
  return readJsonItem(storage, key, z.boolean());
}

// The interface language chosen in Preferences (PREF-08); null when absent or invalid.
export function readStoredLocale(storage: Storage, key: string): AppLocale | null {
  return readJsonItem(storage, key, z.enum(['fr', 'en']));
}
