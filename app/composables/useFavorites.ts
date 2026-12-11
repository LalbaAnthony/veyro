import { computed, shallowRef } from 'vue';
import type { ArticleDto } from '../../shared/types/api';
import { veyroDatabase } from '../storage/database';
import { addFavorite, countFavorites, readFavorites, removeFavorite } from '../storage/favorites';
import { toSnapshot } from '../storage/snapshot';
import type { FavoritesHandle } from '../types/article';
import type { ArticleSnapshot } from '../types/storage';

// The favorites of the document, shared by every screen that shows an article (ART-05, ART-07). The
// pressed state changes at once; a failed write puts it back and is logged.
const ids = shallowRef<ReadonlySet<string>>(new Set());
let loading: Promise<void> | null = null;

function withId(id: string, present: boolean): void {
  const next = new Set(ids.value);
  if (present) {
    next.add(id);
  } else {
    next.delete(id);
  }
  ids.value = next;
}

async function load(): Promise<void> {
  try {
    const favorites = await readFavorites(await veyroDatabase());
    ids.value = new Set(favorites.map((favorite) => favorite.id));
  } catch (error) {
    loading = null;
    console.error('The favorites could not be read.', error);
  }
}

// FAV-06: persistent storage lowers the risk of eviction; the browser may refuse it.
async function requestPersistentStorage(): Promise<void> {
  if (!('storage' in navigator) || !('persist' in navigator.storage)) {
    return;
  }
  try {
    await navigator.storage.persist();
  } catch (error) {
    console.warn('Persistent storage could not be requested.', error);
  }
}

async function toggle(article: ArticleDto | ArticleSnapshot): Promise<void> {
  // The first read would otherwise overwrite a change made before it ends.
  if (loading !== null) {
    await loading;
  }
  const adding = !ids.value.has(article.id);
  withId(article.id, adding);
  try {
    const database = await veyroDatabase();
    if (!adding) {
      await removeFavorite(database, article.id);
      return;
    }
    const first = (await countFavorites(database)) === 0;
    await addFavorite(database, toSnapshot(article), Date.now());
    if (first) {
      await requestPersistentStorage();
    }
  } catch (error) {
    withId(article.id, !adding);
    console.error('The favorite could not be stored.', error);
  }
}

// Reads the favorites again, after a change made outside toggle: an import or Clear all.
async function reload(): Promise<void> {
  if (loading !== null) {
    await loading;
  }
  loading = load();
  await loading;
}

export function useFavorites(): FavoritesHandle {
  loading ??= load();
  return { ids: computed(() => ids.value), toggle, reload };
}
