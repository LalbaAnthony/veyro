import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFavorites } from '../../../app/storage/favorites';
import { deleteTestDatabase, testArticle } from '../storage/support';

const persist = vi.fn<() => Promise<boolean>>(() => Promise.resolve(true));

// The composable keeps its state in the module: each test imports a fresh copy, with its own
// connection to the database.
async function freshModules() {
  vi.resetModules();
  const [{ useFavorites }, { veyroDatabase }] = await Promise.all([
    import('../../../app/composables/useFavorites'),
    import('../../../app/storage/database'),
  ]);
  return { useFavorites, veyroDatabase };
}

describe('useFavorites (ART-07, FAV-06)', () => {
  let modules: Awaited<ReturnType<typeof freshModules>>;

  beforeEach(async () => {
    persist.mockClear();
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
    modules = await freshModules();
  });

  afterEach(async () => {
    await deleteTestDatabase(await modules.veyroDatabase());
  });

  it('stores a local copy of the article and removes it on the second press (ART-07)', async () => {
    const favorites = modules.useFavorites();

    await favorites.toggle(testArticle(1));

    expect(favorites.ids.value.has(testArticle(1).id)).toBe(true);
    expect(await readFavorites(await modules.veyroDatabase())).toEqual([
      expect.objectContaining({ ...testArticle(1), sourceName: 'Lobsters' }),
    ]);

    await favorites.toggle(testArticle(1));

    expect(favorites.ids.value.has(testArticle(1).id)).toBe(false);
    expect(await readFavorites(await modules.veyroDatabase())).toEqual([]);
  });

  it('asks for persistent storage when the first favorite is added only (FAV-06)', async () => {
    const favorites = modules.useFavorites();

    await favorites.toggle(testArticle(1));
    await favorites.toggle(testArticle(2));

    expect(persist).toHaveBeenCalledOnce();
  });

  it('reads the stored favorites on first use (ART-05)', async () => {
    await modules.useFavorites().toggle(testArticle(3));
    const reloaded = await freshModules();

    const favorites = reloaded.useFavorites();

    await vi.waitFor(() => {
      expect(favorites.ids.value.has(testArticle(3).id)).toBe(true);
    });
    (await modules.veyroDatabase()).close();
    modules = reloaded;
  });
});
