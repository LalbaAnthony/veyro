import { sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { PopularityLevel } from '../../shared/types/api';
import type { PopularityCounts } from '../types/feed-page';

// Popularity levels of the feed (docs/architecture.md, "Popularity"; ART-09).

// A source has levels once it has this many articles with a popularity in the database.
export const MIN_POPULARITY_SAMPLE = 10;
// Lowest percentile rank of levels 3 and 2; level 1 below.
export const LEVEL_3_RANK = 0.8;
export const LEVEL_2_RANK = 0.5;

// CTE `popularity_ranks`: for each source and each popularity value of its articles, the number of
// its articles with a lower value, with that value, and with a value at all. One index-only scan of
// articles_source_id_popularity_idx, whatever the page.
export const POPULARITY_RANKS: SQL = sql`popularity_ranks as (
  select
    source_id,
    popularity,
    (sum(count(*)) over (partition by source_id order by popularity) - count(*))::int as below,
    count(*)::int as equal,
    (sum(count(*)) over (partition by source_id))::int as total
  from articles
  where popularity is not null
  group by source_id, popularity
)`;

// Joins each article `a` to the counts of its own popularity value, when it has one.
export const POPULARITY_JOIN: SQL = sql`left join popularity_ranks r on r.source_id = a.source_id and r.popularity = a.popularity`;

// The counts of the joined article as a JSON object, null when it has no popularity.
export const POPULARITY_COUNTS: SQL = sql`case when r.source_id is null then null
  else json_build_object('below', r.below, 'equal', r.equal, 'total', r.total) end`;

// The level of an article from the counts of its source, null without a popularity or when its
// source has too few articles with one. The percentile rank counts ties as half below: a source
// whose articles all share the same value puts them all at level 2.
export function popularityLevel(counts: PopularityCounts | null): PopularityLevel | null {
  if (counts === null || counts.total < MIN_POPULARITY_SAMPLE) {
    return null;
  }
  const rank = (counts.below + counts.equal / 2) / counts.total;
  if (rank >= LEVEL_3_RANK) {
    return 3;
  }
  return rank >= LEVEL_2_RANK ? 2 : 1;
}
