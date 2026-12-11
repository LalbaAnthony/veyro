import type { FavoritesMerge } from '../types/favorites';
import type { ArticleSnapshot, FavoriteRecord, VeyroDatabase } from '../types/storage';
import { favoriteRecordSchema, parseStoredRecord } from '../validation/storage';

// Favorites: local copies of articles, unbounded (FAV-01, NFR-04).

// From the most recently added to the oldest (FAV-01).
export async function readFavorites(database: VeyroDatabase): Promise<FavoriteRecord[]> {
  const records = await database.getAllFromIndex('favorites', 'addedAt');
  return records.reverse().flatMap((raw) => parseStoredRecord(favoriteRecordSchema, raw, 'favorites') ?? []);
}

export async function countFavorites(database: VeyroDatabase): Promise<number> {
  return database.count('favorites');
}

export async function isFavorite(database: VeyroDatabase, id: string): Promise<boolean> {
  return (await database.getKey('favorites', id)) !== undefined;
}

// Adds a favorite at `addedAt`. A favorite already present is kept as it is (FAV-05). Returns whether
// the article was added.
export async function addFavorite(database: VeyroDatabase, article: ArticleSnapshot, addedAt: number): Promise<boolean> {
  const transaction = database.transaction('favorites', 'readwrite');
  const present = (await transaction.store.getKey(article.id)) !== undefined;
  if (!present) {
    await transaction.store.add({ ...article, addedAt });
  }
  await transaction.done;
  return !present;
}

// Merges imported favorites in one transaction, all or nothing (FAV-05): the favorite already present
// for an article is kept as it is, and an article the file holds twice is added once.
export async function mergeFavorites(database: VeyroDatabase, favorites: readonly FavoriteRecord[]): Promise<FavoritesMerge> {
  const transaction = database.transaction('favorites', 'readwrite');
  let imported = 0;
  let present = 0;
  for (const favorite of favorites) {
    if ((await transaction.store.getKey(favorite.id)) === undefined) {
      await transaction.store.add(favorite);
      imported += 1;
    } else {
      present += 1;
    }
  }
  await transaction.done;
  return { imported, present };
}

export async function removeFavorite(database: VeyroDatabase, id: string): Promise<void> {
  await database.delete('favorites', id);
}

// Clear all (FAV-03).
export async function clearFavorites(database: VeyroDatabase): Promise<void> {
  await database.clear('favorites');
}
