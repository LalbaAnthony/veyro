import { sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { Database } from '../types/db';
import type { FeedFilter, OlderPosition, RecentPosition } from '../types/feed-page';
import type { OlderRow, RecentRow } from '../types/rows';
import { readOlderRows, readRecentRows } from '../validation/rows';

// Queries of the feed algorithm (docs/architecture.md, "Feed algorithm").

// Phase 1 holds the articles published within the 72 hours before the reference time (FEED-04).
export const RECENT_WINDOW_HOURS = 72;
// An article 24 hours older has half the weight (FEED-04).
export const HALF_LIFE_HOURS = 24;
// u = (n + 0.5) / 2^52, with n the first 52 bits of md5(seed || id): uniform in the open interval
// (0, 1), and exact in double precision.
const U_DENOMINATOR = 2 ** 52;

// A list of strings as one parameter: a JSON array expanded by PostgreSQL. An empty list is valid.
function textList(values: readonly string[]): SQL {
  return sql`(select jsonb_array_elements_text(${JSON.stringify(values)}::jsonb))`;
}

function isoTimestamp(column: SQL, precision: 'MS' | 'US'): SQL {
  return sql`to_char(${column} at time zone 'UTC', ${`YYYY-MM-DD"T"HH24:MI:SS.${precision}"Z"`})`;
}

// Eligible set, shared by both phases: collected before the reference time (FEED-03), from a visible
// source (PREF-06, SRC-06), not seen, and without an excluded keyword (PREF-05).
function eligible(filter: FeedFilter): SQL {
  return sql`a.collected_at <= ${filter.asOf.toISOString()}::timestamptz
    and a.source_id in ${textList(filter.sourceIds)}
    and a.id not in ${textList(filter.exclude)}
    and not (a.match_text ~ any (array${textList(filter.keywordPatterns)}))`;
}

function windowStart(filter: FeedFilter): SQL {
  return sql`${filter.asOf.toISOString()}::timestamptz - make_interval(hours => ${RECENT_WINDOW_HOURS})`;
}

// Phase 1: the recent window, sorted by the weighted sampling key ln(u) / w, with
// w = 2^(-age / 24 h) (Efraimidis–Spirakis), descending, ties broken by ascending identifier. The key
// depends only on the seed, the reference time and the article: the order is the same on every page
// and whatever the preferences (FEED-15).
export async function selectRecentArticles(
  db: Database,
  filter: FeedFilter,
  after: RecentPosition | null,
  limit: number,
): Promise<RecentRow[]> {
  const rows = await db.execute(sql`
    with recent as (
      select
        a.id, a.url, a.discussion_url, a.source_id, a.title, a.excerpt, a.published_at,
        greatest(0, extract(epoch from ${filter.asOf.toISOString()}::timestamptz - a.published_at)::float8 / 3600) as age_hours,
        ((('x' || substr(md5(${filter.seed}::text || a.id), 1, 13))::bit(52)::bigint)::float8 + 0.5) / ${U_DENOMINATOR}::float8 as u
      from articles a
      where a.published_at > ${windowStart(filter)}
        and ${eligible(filter)}
    ),
    keyed as (
      select recent.*, ln(u) / power(2::float8, -age_hours / ${HALF_LIFE_HOURS}::float8) as key
      from recent
    )
    select id, url, discussion_url, source_id, title, excerpt, ${isoTimestamp(sql`published_at`, 'MS')} as published_at, key
    from keyed
    ${after === null ? sql`` : sql`where key < ${after.key}::float8 or (key = ${after.key}::float8 and id > ${after.id})`}
    order by key desc, id asc
    limit ${limit}
  `);
  return readRecentRows(rows);
}

// Phase 2: the articles published before the recent window, from newest to oldest (FEED-05).
export async function selectOlderArticles(
  db: Database,
  filter: FeedFilter,
  after: OlderPosition | null,
  limit: number,
): Promise<OlderRow[]> {
  const rows = await db.execute(sql`
    select
      a.id, a.url, a.discussion_url, a.source_id, a.title, a.excerpt,
      ${isoTimestamp(sql`a.published_at`, 'MS')} as published_at,
      ${isoTimestamp(sql`a.published_at`, 'US')} as published_position
    from articles a
    where a.published_at <= ${windowStart(filter)}
      and ${eligible(filter)}
      ${after === null ? sql`` : sql`and (a.published_at, a.id) < (${after.publishedAt}::timestamptz, ${after.id})`}
    order by a.published_at desc, a.id desc
    limit ${limit}
  `);
  return readOlderRows(rows);
}
