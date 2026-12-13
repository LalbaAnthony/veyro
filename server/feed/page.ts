import { visibleSourceIds } from '../../shared/catalog/visibility';
import type { FeedArticleDto, FeedCursor, FeedRequest, FeedResponse } from '../../shared/types/api';
import { decodeFeedCursor, encodeFeedCursor } from '../../shared/validation/api';
import { ApiError } from '../http/api';
import type { Database } from '../types/db';
import type { FeedFilter } from '../types/feed-page';
import type { OlderRow, RecentRow } from '../types/rows';
import { keywordPatterns } from './keywords';
import { popularityLevel } from './popularity';
import { selectOlderArticles, selectRecentArticles } from './query';

// POST /api/feed (docs/architecture.md, "POST /api/feed" and "Feed algorithm").
export const FEED_PAGE_SIZE = 50;

function toDto(row: RecentRow | OlderRow): FeedArticleDto {
  return {
    id: row.id,
    url: row.url,
    discussionUrl: row.discussion_url,
    sourceId: row.source_id,
    title: row.title,
    excerpt: row.excerpt,
    publishedAt: row.published_at,
    popularity: popularityLevel(row.popularity_counts),
  };
}

function readCursor(cursor: string | null): FeedCursor | null {
  if (cursor === null) {
    return null;
  }
  const decoded = decodeFeedCursor(cursor);
  if (decoded === null) {
    throw new ApiError(400, 'invalid_cursor', 'The cursor is unreadable: start a new session.');
  }
  return decoded;
}

// One page of a session: phase 1 first, then phase 2, both within the same page when phase 1 runs
// out (FEED-04, FEED-05). Each phase reads one row more than it needs, to know whether more follow.
// A partial page with a null cursor means that both phases are exhausted (FEED-12).
export async function readFeedPage(db: Database, request: FeedRequest, now: Date): Promise<FeedResponse> {
  // The first request of a session sets its reference time (FEED-03).
  const asOf = request.session.asOf === null ? now : new Date(request.session.asOf);
  const cursor = readCursor(request.cursor);
  const sourceIds = visibleSourceIds(request.preferences);
  if (sourceIds.length === 0) {
    return { asOf: asOf.toISOString(), articles: [], nextCursor: null };
  }
  const filter: FeedFilter = {
    asOf,
    seed: request.session.seed,
    sourceIds,
    exclude: request.exclude,
    keywordPatterns: keywordPatterns(request.preferences.excludedKeywords),
  };

  const recent =
    cursor?.phase === 2
      ? []
      : await selectRecentArticles(db, filter, cursor === null ? null : { key: cursor.key, id: cursor.id }, FEED_PAGE_SIZE + 1);
  const lastRecent = recent[FEED_PAGE_SIZE - 1];
  if (recent.length > FEED_PAGE_SIZE && lastRecent !== undefined) {
    return {
      asOf: asOf.toISOString(),
      articles: recent.slice(0, FEED_PAGE_SIZE).map(toDto),
      nextCursor: encodeFeedCursor({ v: 1, phase: 1, key: lastRecent.key, id: lastRecent.id }),
    };
  }

  const remaining = FEED_PAGE_SIZE - recent.length;
  const older = await selectOlderArticles(
    db,
    filter,
    cursor?.phase === 2 ? { publishedAt: cursor.publishedAt, id: cursor.id } : null,
    remaining + 1,
  );
  const page = older.slice(0, remaining);
  const articles = [...recent.map(toDto), ...page.map(toDto)];
  if (older.length <= remaining) {
    return { asOf: asOf.toISOString(), articles, nextCursor: null };
  }

  // The page is full and more articles follow: the position after its last article.
  const lastOlder = page.at(-1);
  const last = recent.at(-1);
  let nextCursor: FeedCursor;
  if (lastOlder !== undefined) {
    nextCursor = { v: 1, phase: 2, publishedAt: lastOlder.published_position, id: lastOlder.id };
  } else if (last !== undefined) {
    // Phase 1 filled the page exactly: the next page starts phase 2.
    nextCursor = { v: 1, phase: 1, key: last.key, id: last.id };
  } else {
    throw new Error('A full feed page has no last article.');
  }
  return { asOf: asOf.toISOString(), articles, nextCursor: encodeFeedCursor(nextCursor) };
}
