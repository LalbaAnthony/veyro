import { lt, sql } from 'drizzle-orm';
import { articles } from '../db/schema';
import type { Database } from '../types/db';

// Retention: an article is deleted 90 days after its publication date (AGG-03). Returns the number
// of deleted articles.
export async function purgeExpiredArticles(db: Database): Promise<number> {
  const deleted = await db
    .delete(articles)
    .where(lt(articles.publishedAt, sql`now() - interval '90 days'`))
    .returning({ id: articles.id });
  return deleted.length;
}
