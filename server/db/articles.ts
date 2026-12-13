import { and, eq, sql } from 'drizzle-orm';
import type { PgInsertValue } from 'drizzle-orm/pg-core';
import { findSource } from '../../shared/catalog/sources';
import { buildMatchText } from '../../shared/text/keywords';
import { characterCount } from '../../shared/text/length';
import { identifyArticleUrl, normalizeArticleUrl } from '../../shared/text/url';
import type { Language } from '../../shared/types/catalog';
import type { ArticleInput, InsertResult } from '../types/article';
import type { Database } from '../types/db';
import { articles } from './schema';

// Full-text configuration per article language (docs/architecture.md, "Search").
const SEARCH_CONFIGURATIONS = { fr: 'french', en: 'english' } as const satisfies Record<Language, string>;

const MAX_TITLE_LENGTH = 300;
const MAX_EXCERPT_LENGTH = 500;
// Upper bound of the integer column.
const MAX_POPULARITY = 2_147_483_647;
// Keeps each statement far below PostgreSQL's limit of 65,535 parameters.
const ROWS_PER_STATEMENT = 500;

function hasValidText(item: ArticleInput): boolean {
  const titleLength = characterCount(item.title);
  return (
    titleLength > 0 &&
    titleLength <= MAX_TITLE_LENGTH &&
    (item.excerpt === null || characterCount(item.excerpt) <= MAX_EXCERPT_LENGTH)
  );
}

// A popularity the column accepts (ART-09), or null.
function storablePopularity(popularity: number | null): number | null {
  return popularity !== null && Number.isInteger(popularity) && popularity >= 0 && popularity <= MAX_POPULARITY ? popularity : null;
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

// Stores the items of one source in a single transaction, shared by the aggregator and the seeder.
// The identifier derives from the normalized URL; an article already stored is ignored (ART-03),
// except that the source which stored it refreshes its popularity (ART-09). Items with a URL other
// than http(s) or out-of-bounds text are skipped; a popularity out of the column's bounds is dropped.
export async function insertSourceArticles(
  db: Database,
  sourceId: string,
  items: readonly ArticleInput[],
): Promise<InsertResult> {
  const source = findSource(sourceId);
  if (source === undefined) {
    throw new Error(`Unknown source "${sourceId}": every stored article belongs to a catalog source.`);
  }
  const configuration = SEARCH_CONFIGURATIONS[source.language];

  const rows: PgInsertValue<typeof articles>[] = [];
  const popularities = new Map<string, number>();
  // Two items of the same batch with the same identifier: the first one wins, as across sources.
  const batchIds = new Set<string>();
  for (const item of items) {
    const identity = await identifyArticleUrl(item.url);
    if (identity === null || !hasValidText(item) || batchIds.has(identity.id)) {
      continue;
    }
    batchIds.add(identity.id);
    const popularity = storablePopularity(item.popularity);
    if (popularity !== null) {
      popularities.set(identity.id, popularity);
    }
    rows.push({
      id: identity.id,
      url: identity.url,
      discussionUrl: item.discussionUrl === null ? null : (normalizeArticleUrl(item.discussionUrl)?.url ?? null),
      sourceId: source.id,
      language: source.language,
      title: item.title,
      excerpt: item.excerpt,
      publishedAt: item.publishedAt,
      popularity,
      matchText: buildMatchText(item.title, item.excerpt),
      // Formula of docs/architecture.md, "Search": changing it requires a migration that recomputes the column.
      searchVector: sql`setweight(to_tsvector(${configuration}::regconfig, unaccent(${item.title})), 'A')
        || setweight(to_tsvector(${configuration}::regconfig, unaccent(${item.excerpt ?? ''})), 'B')`,
    });
  }

  if (rows.length === 0) {
    return { inserted: 0, skipped: items.length };
  }
  const inserted = await db.transaction(async (transaction) => {
    const storedIds = new Set<string>();
    for (const statementRows of chunk(rows, ROWS_PER_STATEMENT)) {
      const stored = await transaction
        .insert(articles)
        .values(statementRows)
        .onConflictDoNothing({ target: articles.id })
        .returning({ id: articles.id });
      for (const { id } of stored) {
        storedIds.add(id);
      }
    }
    // The other articles already existed: the latest count of their own source replaces the stored
    // one. An article stored by another source keeps its own (ART-03); a count the source no longer
    // exposes is kept.
    for (const [id, popularity] of popularities) {
      if (storedIds.has(id)) {
        continue;
      }
      await transaction
        .update(articles)
        .set({ popularity })
        .where(
          and(eq(articles.id, id), eq(articles.sourceId, source.id), sql`${articles.popularity} is distinct from ${popularity}`),
        );
    }
    return storedIds.size;
  });
  return { inserted, skipped: items.length - inserted };
}
