import type { ArticleDto, FilterPreferences } from '../types/api';
import type { Source, SourceId } from '../types/catalog';
import { buildMatchText, matchesAnyKeyword } from '../text/keywords';
import { findSource, SOURCES } from './sources';

// Computed the same way by the server (feed query) and the client (reserve filtering, Sources page).

// PREF-02 to PREF-04: the source is active, its language is active, and at least one of its themes is active.
export function isSourceVisible(source: Source, preferences: FilterPreferences): boolean {
  return (
    !preferences.disabledSources.includes(source.id) &&
    !preferences.disabledLanguages.includes(source.language) &&
    source.themes.some((theme) => !preferences.disabledThemes.includes(theme))
  );
}

// Catalog sources only: a source removed from the catalog is never visible (SRC-06).
export function visibleSourceIds(preferences: FilterPreferences): SourceId[] {
  return SOURCES.filter((source) => isSourceVisible(source, preferences)).map((source) => source.id);
}

// PREF-06: a visible source and no excluded keyword in the title or the excerpt.
export function isArticleVisible(
  article: Pick<ArticleDto, 'sourceId' | 'title' | 'excerpt'>,
  preferences: FilterPreferences,
): boolean {
  const source = findSource(article.sourceId);
  if (source === undefined || !isSourceVisible(source, preferences)) {
    return false;
  }
  return !matchesAnyKeyword(buildMatchText(article.title, article.excerpt), preferences.excludedKeywords);
}
