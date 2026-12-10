import { sql } from 'drizzle-orm';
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

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

// Stores the items of one source in a single transaction, shared by the aggregator and the seeder.
// The identifier derives from the normalized URL; an article already stored, whatever its source,
// is ignored entirely (ART-03). Items with a URL other than http(s) or out-of-bounds text are skipped.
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
  // Two items of the same batch with the same identifier: the first one wins, as across sources.
  const batchIds = new Set<string>();
  for (const item of items) {
    const identity = await identifyArticleUrl(item.url);
    if (identity === null || !hasValidText(item) || batchIds.has(identity.id)) {
      continue;
    }
    batchIds.add(identity.id);
    rows.push({
      id: identity.id,
      url: identity.url,
      discussionUrl: item.discussionUrl === null ? null : (normalizeArticleUrl(item.discussionUrl)?.url ?? null),
      sourceId: source.id,
      language: source.language,
      title: item.title,
      excerpt: item.excerpt,
      publishedAt: item.publishedAt,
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
    let count = 0;
    for (const statementRows of chunk(rows, ROWS_PER_STATEMENT)) {
      const stored = await transaction
        .insert(articles)
        .values(statementRows)
        .onConflictDoNothing({ target: articles.id })
        .returning({ id: articles.id });
      count += stored.length;
    }
    return count;
  });
  return { inserted, skipped: items.length - inserted };
}
