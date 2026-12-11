import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { favoritesExport, importFavoritesFile } from '../../../app/favorites/transfer';
import { addFavorite, readFavorites } from '../../../app/storage/favorites';
import { toSnapshot } from '../../../app/storage/snapshot';
import type { VeyroDatabase } from '../../../app/types/storage';
import { deleteTestDatabase, openTestDatabase, referenceTime, testArticle } from '../storage/support';

// 10 December 2026, 09:30 in the time zone of the run: the file name takes the local date.
const EXPORT_TIME = new Date(2026, 11, 10, 9, 30);

function favorite(n: number, addedAt: number) {
  return { ...toSnapshot(testArticle(n)), addedAt };
}

describe('favorites export (FAV-04)', () => {
  it('writes every favorite in the documented format, named after the local date', () => {
    const file = favoritesExport([favorite(2, referenceTime(1000)), favorite(1, referenceTime())], EXPORT_TIME);

    expect(file.name).toBe('veyro-favorites-2026-12-10.json');
    const expected = {
      format: 'veyro-favorites',
      version: 1,
      exportedAt: EXPORT_TIME.toISOString(),
      favorites: [
        { ...toSnapshot(testArticle(2)), addedAt: new Date(referenceTime(1000)).toISOString() },
        { ...toSnapshot(testArticle(1)), addedAt: new Date(referenceTime()).toISOString() },
      ],
    };
    expect(file.content).toBe(`${JSON.stringify(expected, null, 2)}\n`);
  });
});

describe('favorites import (FAV-05)', () => {
  let database: VeyroDatabase;

  beforeEach(async () => {
    database = await openTestDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await deleteTestDatabase(database);
  });

  it('merges an exported file without duplicates, and counts what it brought', async () => {
    const present = favorite(1, referenceTime());
    await addFavorite(database, toSnapshot(testArticle(1)), referenceTime());
    const file = favoritesExport([favorite(2, referenceTime(1000)), favorite(1, referenceTime(5000))], EXPORT_TIME);

    expect(await importFavoritesFile(database, file.content)).toEqual({ kind: 'imported', imported: 1, present: 1 });
    expect(await readFavorites(database)).toEqual([favorite(2, referenceTime(1000)), present]);
  });

  it('restores on another device what was exported', async () => {
    const exported = [favorite(3, referenceTime(2000)), favorite(2, referenceTime(1000))];
    const file = favoritesExport(exported, EXPORT_TIME);

    expect(await importFavoritesFile(database, file.content)).toEqual({ kind: 'imported', imported: 2, present: 0 });
    expect(await readFavorites(database)).toEqual(exported);
  });

  it('says that a valid file holds no favorites', async () => {
    const file = favoritesExport([], EXPORT_TIME);

    expect(await importFavoritesFile(database, file.content)).toEqual({ kind: 'empty' });
  });

  it.each([
    ['a file that is not JSON', 'favorites'],
    ['another JSON document', JSON.stringify({ favorites: [] })],
    ['a later version of the format', JSON.stringify({ format: 'veyro-favorites', version: 2, exportedAt: EXPORT_TIME.toISOString(), favorites: [] })],
  ])('rejects %s without writing anything', async (_case, content) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(await importFavoritesFile(database, content)).toEqual({ kind: 'invalid' });
    expect(await readFavorites(database)).toEqual([]);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('rejects the whole file when one favorite is invalid, writing none of the others', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const file = favoritesExport([favorite(1, referenceTime()), { ...favorite(2, referenceTime()), url: 'javascript:alert(1)' }], EXPORT_TIME);

    expect(await importFavoritesFile(database, file.content)).toEqual({ kind: 'invalid' });
    expect(await readFavorites(database)).toEqual([]);
  });
});

describe('local copies of articles (HIST-06, FAV-01, SRC-06)', () => {
  it('keeps the source name of a copy whose source left the catalog, and only the article fields', () => {
    const copy = { ...toSnapshot(testArticle(1, { sourceId: 'removed-source' })), sourceName: 'Removed Source', viewedAt: referenceTime() };

    expect(toSnapshot(copy)).toEqual({ ...testArticle(1, { sourceId: 'removed-source' }), sourceName: 'Removed Source' });
  });
});
