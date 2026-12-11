import { mergeFavorites } from '../storage/favorites';
import type { DownloadFile, FavoritesFile, FavoritesImport } from '../types/favorites';
import type { FavoriteRecord, VeyroDatabase } from '../types/storage';
import { parseFavoritesFile } from '../validation/favorites';

// Export and import of the favorites (FAV-04, FAV-05), the only transfer of data between devices.

// The date of the file name, in the time zone of the browser.
function localDate(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${String(now.getFullYear())}-${month}-${day}`;
}

// The file of every favorite, in the order given (FAV-04).
export function favoritesExport(favorites: readonly FavoriteRecord[], now: Date): DownloadFile {
  const file: FavoritesFile = {
    format: 'veyro-favorites',
    version: 1,
    exportedAt: now.toISOString(),
    favorites: favorites.map((favorite) => ({
      id: favorite.id,
      url: favorite.url,
      discussionUrl: favorite.discussionUrl,
      sourceId: favorite.sourceId,
      sourceName: favorite.sourceName,
      title: favorite.title,
      excerpt: favorite.excerpt,
      publishedAt: favorite.publishedAt,
      addedAt: new Date(favorite.addedAt).toISOString(),
    })),
  };
  return { name: `veyro-favorites-${localDate(now)}.json`, content: `${JSON.stringify(file, null, 2)}\n` };
}

// Merges the favorites of an exported file (FAV-05). An invalid file is rejected before any write.
export async function importFavoritesFile(database: VeyroDatabase, text: string): Promise<FavoritesImport> {
  const favorites = parseFavoritesFile(text);
  if (favorites === null) {
    return { kind: 'invalid' };
  }
  if (favorites.length === 0) {
    return { kind: 'empty' };
  }
  return { kind: 'imported', ...(await mergeFavorites(database, favorites)) };
}

// Downloads the file through a link to a blob: no dialog, and nothing leaves the browser.
export function downloadFile(file: DownloadFile): void {
  const url = URL.createObjectURL(new Blob([file.content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // Revoked once the download has started from it.
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
