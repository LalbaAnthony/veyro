import { SOURCES } from '../../shared/catalog/sources';
import type { ArticleDto, SearchQuery, SearchResponse } from '../../shared/types/api';
import type { SourceId } from '../../shared/types/catalog';
import { MAX_SEARCH_PAGE, SEARCH_PAGE_SIZE } from '../../shared/validation/api';
import type { Database } from '../types/db';
import type { SearchRow } from '../types/rows';
import { selectSearchArticles } from './query';

// GET /api/search (docs/architecture.md, "GET /api/search" and "Search").

// The catalog sources left by the source and theme filters (SEARCH-04): only catalog sources are
// searched (SRC-06). An empty list is no filter; identifiers unknown to the catalog are ignored, so
// a filter made only of unknown identifiers leaves no source. A theme keeps a source that carries it
// among others.
export function searchSourceIds(query: Pick<SearchQuery, 'sources' | 'themes'>): SourceId[] {
  const sources = query.sources ?? [];
  const themes = query.themes ?? [];
  return SOURCES.filter(
    (source) =>
      (sources.length === 0 || sources.includes(source.id)) &&
      (themes.length === 0 || source.themes.some((theme) => themes.includes(theme))),
  ).map((source) => source.id);
}

function toDto(row: SearchRow): ArticleDto {
  return {
    id: row.id,
    url: row.url,
    discussionUrl: row.discussion_url,
    sourceId: row.source_id,
    title: row.title,
    excerpt: row.excerpt,
    publishedAt: row.published_at,
  };
}

// One page of 20 results, up to page 25, that is 500 results (SEARCH-06). The query reads one row
// more than the page to know whether more follow; the last page never has more. Preferences play no
// part: the whole database is searched, seen articles included (SEARCH-05).
export async function readSearchPage(db: Database, query: SearchQuery): Promise<SearchResponse> {
  const sourceIds = searchSourceIds(query);
  if (sourceIds.length === 0) {
    return { articles: [], page: query.page, hasMore: false };
  }
  const rows = await selectSearchArticles(
    db,
    { query: query.q, sourceIds, language: query.language ?? null },
    (query.page - 1) * SEARCH_PAGE_SIZE,
    SEARCH_PAGE_SIZE + 1,
  );
  return {
    articles: rows.slice(0, SEARCH_PAGE_SIZE).map(toDto),
    page: query.page,
    hasMore: rows.length > SEARCH_PAGE_SIZE && query.page < MAX_SEARCH_PAGE,
  };
}
