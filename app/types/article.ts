import type { ComputedRef } from 'vue';
import type { ArticleDto } from '../../shared/types/api';
import type { ThemeId } from '../../shared/types/catalog';
import type { ArticleSnapshot } from './storage';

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
  readonly toggle: (article: ArticleDto | ArticleSnapshot) => Promise<void>;
  // Reads the favorites again, after an import or Clear all.
  readonly reload: () => Promise<void>;
}

// The notice that follows a share (ART-08): the copy confirmation, or the field to copy the link from.
export type ShareNotice = 'copied' | 'manual' | null;

export interface ShareNoticeHandle {
  readonly notice: ComputedRef<ShareNotice>;
  // The link of the selectable field.
  readonly link: ComputedRef<string>;
  readonly share: (article: ArticleDto) => Promise<void>;
  readonly close: () => void;
}

export interface ShareNoticesProps {
  readonly notice: ShareNotice;
  readonly link: string;
}

export interface ThemeCartoucheProps {
  readonly theme: ThemeId;
}

export interface ArticleRowProps {
  // An article of the API, or a local copy that names its source (History, Favorites).
  readonly article: ArticleDto | ArticleSnapshot;
  readonly favorite: boolean;
  // Time of the clock the relative date is measured against, in milliseconds since the epoch.
  readonly now: number;
  // The excerpt under the date, cut at 2 lines: on Search only.
  readonly excerpt: boolean;
  readonly menuOpen: boolean;
}

export interface OverflowMenuProps {
  // Identifier of the menu, referenced by the aria-controls of its button.
  readonly id: string;
  // The More actions button the menu is anchored to.
  readonly anchor: HTMLElement | null;
  readonly discussionUrl: string | null;
}

// A list of article rows (History, Favorites): the rows of the articles given, one menu open at most.
export interface ArticleListProps {
  readonly articles: readonly (ArticleDto | ArticleSnapshot)[];
  readonly now: number;
}
