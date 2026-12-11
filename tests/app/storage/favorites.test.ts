import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addFavorite,
  clearFavorites,
  isFavorite,
  mergeFavorites,
  readFavorites,
  removeFavorite,
} from '../../../app/storage/favorites';
import { toSnapshot } from '../../../app/storage/snapshot';
import type { VeyroDatabase } from '../../../app/types/storage';
import { deleteTestDatabase, openRawDatabase, openTestDatabase, referenceTime, testArticle } from './support';

describe('favorites (FAV-01 to FAV-05)', () => {
  let database: VeyroDatabase;

  beforeEach(async () => {
    database = await openTestDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await deleteTestDatabase(database);
  });

  it('lists the favorites from the most recently added, as local copies (FAV-01)', async () => {
    await addFavorite(database, toSnapshot(testArticle(1)), referenceTime());
    await addFavorite(database, toSnapshot(testArticle(2)), referenceTime(1000));

    expect(await readFavorites(database)).toEqual([
      { ...testArticle(2), sourceName: 'Lobsters', addedAt: referenceTime(1000) },
      { ...testArticle(1), sourceName: 'Lobsters', addedAt: referenceTime() },
    ]);
  });

  it('keeps the favorite already present for an article added again (FAV-05)', async () => {
    expect(await addFavorite(database, toSnapshot(testArticle(1)), referenceTime())).toBe(true);
    expect(await addFavorite(database, toSnapshot(testArticle(1, { title: 'Changed' })), referenceTime(1000))).toBe(false);

    expect(await readFavorites(database)).toEqual([
      { ...testArticle(1), sourceName: 'Lobsters', addedAt: referenceTime() },
    ]);
  });

  it('removes a favorite, and clears them all (FAV-02, FAV-03)', async () => {
    await addFavorite(database, toSnapshot(testArticle(1)), referenceTime());
    await addFavorite(database, toSnapshot(testArticle(2)), referenceTime());

    await removeFavorite(database, testArticle(1).id);
    expect(await isFavorite(database, testArticle(1).id)).toBe(false);
    expect(await isFavorite(database, testArticle(2).id)).toBe(true);

    await clearFavorites(database);
    expect(await readFavorites(database)).toEqual([]);
  });

  it('merges imported favorites, keeping the ones present and adding an article once (FAV-05)', async () => {
    await addFavorite(database, toSnapshot(testArticle(1)), referenceTime());
    const imported = { ...toSnapshot(testArticle(2)), addedAt: referenceTime(2000) };

    expect(
      await mergeFavorites(database, [
        { ...toSnapshot(testArticle(1, { title: 'Changed' })), addedAt: referenceTime(1000) },
        imported,
        { ...imported, title: 'Twice in the file' },
      ]),
    ).toEqual({ imported: 1, present: 2 });

    expect(await readFavorites(database)).toEqual([imported, { ...toSnapshot(testArticle(1)), addedAt: referenceTime() }]);
  });

  it('discards a corrupted favorite with a warning (P-01)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await addFavorite(database, toSnapshot(testArticle(1)), referenceTime());
    const raw = await openRawDatabase();
    await raw.put('favorites', { ...testArticle(2), url: 'javascript:alert(1)', sourceName: 'Lobsters', addedAt: referenceTime() });
    raw.close();

    expect((await readFavorites(database)).map((favorite) => favorite.id)).toEqual([testArticle(1).id]);
    expect(warn).toHaveBeenCalledOnce();
  });
});
