import type { z } from 'zod';
import type { favoritesFileSchema } from '../validation/favorites';

// The export file of the favorites (FAV-04, docs/architecture.md, "Favorites export format").
export type FavoritesFile = z.infer<typeof favoritesFileSchema>;

// A file to download: its name and its content.
export interface DownloadFile {
  readonly name: string;
  readonly content: string;
}

// The counts of a merge of imported favorites (FAV-05).
export interface FavoritesMerge {
  readonly imported: number;
  readonly present: number;
}

// The outcome of an import (FAV-05): merged with its counts, a valid file without favorites, or a
// file rejected whole.
export type FavoritesImport =
  | ({ readonly kind: 'imported' } & FavoritesMerge)
  | { readonly kind: 'empty' }
  | { readonly kind: 'invalid' };

// The notice of the Favorites page after an import, or after a storage failure.
export type FavoritesNotice = FavoritesImport | { readonly kind: 'storage-failure' } | null;

// How a page that lists local articles stands: reading them, listing them, or the browser refused.
export type LocalListStatus = 'loading' | 'ready' | 'failed';
