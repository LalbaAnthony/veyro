import { z } from 'zod';
import type { FavoriteRecord } from '../types/storage';
import { articleSnapshotSchema } from './storage';

// The export file of the favorites (FAV-04, FAV-05, docs/architecture.md, "Favorites export format"):
// the times are ISO strings in the file, milliseconds since the epoch in the database.

// Stored as a nonnegative number of milliseconds: a time before 1970 would be skipped on every read.
const addedAtSchema = z.iso.datetime().refine((value) => Date.parse(value) >= 0, 'A favorite cannot be added before 1970.');

export const favoritesFileSchema = z.object({
  format: z.literal('veyro-favorites'),
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  favorites: z.array(articleSnapshotSchema.extend({ addedAt: addedAtSchema })),
});

// The favorites of a file exported by Veyro, ready to store; null after a warning when the file is
// not JSON or does not match the format, so that nothing of it is imported (FAV-05).
export function parseFavoritesFile(text: string): FavoriteRecord[] | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.warn('Rejected the imported file: it is not JSON.');
      return null;
    }
    throw error;
  }
  const result = favoritesFileSchema.safeParse(value);
  if (!result.success) {
    console.warn(`Rejected the imported file:\n${z.prettifyError(result.error)}`);
    return null;
  }
  return result.data.favorites.map(({ addedAt, ...article }) => ({ ...article, addedAt: Date.parse(addedAt) }));
}
