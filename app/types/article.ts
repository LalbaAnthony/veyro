import type { ComputedRef } from 'vue';
import type { ArticleDto } from '../../shared/types/api';
import type { ThemeId } from '../../shared/types/catalog';

// What the device offers to share an article (ART-08): each is undefined when the browser lacks it.
export interface ShareDevice {
  readonly share: ((data: ShareData) => Promise<void>) | undefined;
  readonly writeText: ((text: string) => Promise<void>) | undefined;
}

// `shared`: the native share sheet took it; `cancelled`: the user closed the sheet; `copied`: the URL
// is in the clipboard; `manual`: the user has to copy the URL from a selectable field.
export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'manual';

// A field of a cover band: one per theme of the source (DESIGN.md, "Layout").
export interface BandField {
  readonly theme: ThemeId;
  // Translated theme name (I18N-02).
  readonly label: string;
}

export interface FavoritesHandle {
  // Identifiers of the favorites; empty until they are read.
  readonly ids: ComputedRef<ReadonlySet<string>>;
  // Adds or removes a favorite (ART-07); the first one asks for persistent storage (FAV-06).
  readonly toggle: (article: ArticleDto) => Promise<void>;
}
