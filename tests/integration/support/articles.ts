import { eq } from 'drizzle-orm';
import { insertSourceArticles } from '../../../server/db/articles';
import { articles } from '../../../server/db/schema';
import type { Database } from '../../../server/types/db';
import { identifyArticleUrl } from '../../../shared/text/url';
import type { TestArticle } from '../../types/articles';

let sequence = 0;

// Stores articles through the insert function of the aggregator, each under a new URL, then sets
// their collection time. Returns their identifiers, in the given order.
export async function insertArticles(db: Database, items: readonly TestArticle[]): Promise<string[]> {
  const ids: string[] = [];
  for (const item of items) {
    sequence += 1;
    const url = `https://example.com/articles/${sequence}`;
    const identity = await identifyArticleUrl(url);
    if (identity === null) {
      throw new Error(`${url} has no identifier.`);
    }
    const result = await insertSourceArticles(db, item.sourceId, [
      {
        url,
        discussionUrl: null,
        title: item.title ?? `Article ${sequence}`,
        excerpt: item.excerpt ?? null,
        publishedAt: item.publishedAt,
        popularity: item.popularity ?? null,
      },
    ]);
    if (result.inserted !== 1) {
      throw new Error(`${url} was not inserted.`);
    }
    await db
      .update(articles)
      .set({ collectedAt: item.collectedAt ?? item.publishedAt })
      .where(eq(articles.id, identity.id));
    ids.push(identity.id);
  }
  return ids;
}
