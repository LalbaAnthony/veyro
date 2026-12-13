import { sql } from 'drizzle-orm';
import { check, customType, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

// Schema of docs/architecture.md, "Data model". Every change goes through `npm run db:generate`.

const tsvector = customType<{ data: string }>({
  dataType() {
    return 'tsvector';
  },
});

export const articles = pgTable(
  'articles',
  {
    id: text('id').primaryKey(),
    url: text('url').notNull(),
    discussionUrl: text('discussion_url'),
    sourceId: text('source_id').notNull(),
    language: text('language').notNull(),
    title: text('title').notNull(),
    excerpt: text('excerpt'),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
    // Count of votes or comments of the source (ART-09).
    popularity: integer('popularity'),
    collectedAt: timestamp('collected_at', { withTimezone: true }).notNull().defaultNow(),
    matchText: text('match_text').notNull(),
    searchVector: tsvector('search_vector').notNull(),
  },
  (table) => [
    check('articles_language_check', sql`${table.language} IN ('fr', 'en')`),
    check('articles_title_length_check', sql`char_length(${table.title}) <= 300`),
    check('articles_excerpt_length_check', sql`char_length(${table.excerpt}) <= 500`),
    check('articles_popularity_check', sql`${table.popularity} >= 0`),
    index('articles_published_at_id_idx').on(table.publishedAt.desc(), table.id),
    index('articles_source_id_published_at_idx').on(table.sourceId, table.publishedAt.desc()),
    index('articles_search_vector_idx').using('gin', table.searchVector),
    // Distribution of the popularity per source, read by every feed page (docs/architecture.md, "Popularity").
    index('articles_source_id_popularity_idx').on(table.sourceId, table.popularity).where(sql`${table.popularity} is not null`),
  ],
);

export const sourceStates = pgTable('source_states', {
  sourceId: text('source_id').primaryKey(),
  lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
  lastSuccessAt: timestamp('last_success_at', { withTimezone: true }),
  nextAllowedAt: timestamp('next_allowed_at', { withTimezone: true }),
  etag: text('etag'),
  lastModified: text('last_modified'),
  consecutiveFailures: integer('consecutive_failures').notNull().default(0),
  lastError: text('last_error'),
});
