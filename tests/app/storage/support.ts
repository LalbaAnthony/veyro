import 'fake-indexeddb/auto';
import { deleteDB, openDB } from 'idb';
import type { IDBPDatabase } from 'idb';
import { DATABASE_NAME, openVeyroDatabase } from '../../../app/storage/database';
import type { VeyroDatabase } from '../../../app/types/storage';
import type { ArticleDto, FeedArticleDto } from '../../../shared/types/api';

// IndexedDB of the tests: fake-indexeddb, a fresh `veyro` database per test.

const REFERENCE_TIME = Date.parse('2026-12-11T10:00:00.000Z');
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

export function openTestDatabase(): Promise<VeyroDatabase> {
  return openVeyroDatabase();
}

// Closes the connections, then deletes the database.
export async function deleteTestDatabase(...connections: readonly { close(): void }[]): Promise<void> {
  for (const connection of connections) {
    connection.close();
  }
  await deleteDB(DATABASE_NAME);
}

// An untyped connection, to write records the app would never write.
export function openRawDatabase(): Promise<IDBPDatabase> {
  return openDB(DATABASE_NAME);
}

// A valid article, numbered `n`, published `n` hours before the reference time.
export function testArticle(n: number, overrides: Partial<ArticleDto> = {}): ArticleDto {
  return {
    id: String(n).padStart(22, '0'),
    url: `https://example.com/articles/${n}`,
    discussionUrl: null,
    sourceId: 'lobsters',
    title: `Article ${n}`,
    excerpt: null,
    publishedAt: new Date(REFERENCE_TIME - n * HOUR_MS).toISOString(),
    ...overrides,
  };
}

// The same article as the feed returns it: without popularity unless one is given (FEED-17).
export function testFeedArticle(n: number, overrides: Partial<FeedArticleDto> = {}): FeedArticleDto {
  return { ...testArticle(n), popularity: null, ...overrides };
}

export function referenceTime(offsetMs = 0): number {
  return REFERENCE_TIME + offsetMs;
}
