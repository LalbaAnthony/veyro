import { sql } from 'drizzle-orm';
import { isoTimestamp, textList } from '../db/sql';
import type { Database } from '../types/db';
import type { SearchRow } from '../types/rows';
import type { SearchFilter } from '../types/search';
import { readSearchRows } from '../validation/rows';

// Query of the search (docs/architecture.md, "Search").
//
// The language of the query is unknown: it is parsed with both the French and the English
// configuration, and each article is matched against the parse of its own language, the one its
// search_vector was built with (SEARCH-01). Matching an article against either parse would break
// exclusion: "cloud -security" parses to !'secur' in English and !'security' in French, so an English
// article about security would pass through the French parse (SEARCH-02).
//
// Sorted by relevance, the title weighing more than the excerpt (weights A and B of search_vector),
// then from the most recent (SEARCH-03). Offset pagination: relevance does not lend itself to a
// keyset, and the depth is capped.
export async function selectSearchArticles(
  db: Database,
  filter: SearchFilter,
  offset: number,
  limit: number,
): Promise<SearchRow[]> {
  const rows = await db.execute(sql`
    with parsed as (
      select
        websearch_to_tsquery('french', unaccent(${filter.query})) as fr,
        websearch_to_tsquery('english', unaccent(${filter.query})) as en
    ),
    matched as (
      select a.*, case a.language when 'fr' then parsed.fr else parsed.en end as query
      from articles a, parsed
      where a.source_id in ${textList(filter.sourceIds)}
        ${filter.language === null ? sql`` : sql`and a.language = ${filter.language}`}
        and (
          (a.language = 'fr' and a.search_vector @@ parsed.fr)
          or (a.language = 'en' and a.search_vector @@ parsed.en)
        )
    )
    select
      id, url, discussion_url, source_id, title, excerpt,
      ${isoTimestamp(sql`published_at`, 'MS')} as published_at
    from matched
    order by ts_rank_cd(search_vector, query) desc, matched.published_at desc, id desc
    limit ${limit} offset ${offset}
  `);
  return readSearchRows(rows);
}
