import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { insertSourceArticles } from '../../../../server/db/articles';
import { articles } from '../../../../server/db/schema';
import { SEED_ARTICLE_COUNT, seedDatabase } from '../../../../server/db/seeder';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
const { db } = connection;
const NOW = new Date('2026-12-10T12:00:00.000Z');

afterAll(() => connection.close());
beforeEach(() => resetTestDatabase(db));

async function insertRealArticle(): Promise<void> {
  await insertSourceArticles(db, 'linuxfr', [
    { url: 'https://linuxfr.org/news/real', discussionUrl: null, title: 'Real article', excerpt: null, publishedAt: NOW, popularity: null },
  ]);
}

describe('seedDatabase', () => {
  it('refuses NODE_ENV=production and leaves the articles untouched (P-03)', async () => {
    await insertRealArticle();

    await expect(seedDatabase(db, { nodeEnv: 'production', now: NOW })).rejects.toThrow(/NODE_ENV=production/);
    expect(await db.$count(articles)).toBe(1);
  });

  it('replaces every article with the fake ones of the 19 sources', async () => {
    await insertRealArticle();

    const result = await seedDatabase(db, { nodeEnv: 'development', now: NOW });

    expect(result).toEqual({ deleted: 1, inserted: SEED_ARTICLE_COUNT });
    expect(await db.$count(articles)).toBe(SEED_ARTICLE_COUNT);
    const sources = await db.selectDistinct({ sourceId: articles.sourceId }).from(articles);
    expect(sources).toHaveLength(19);
  });

  it('produces the same articles on every run', async () => {
    await seedDatabase(db, { nodeEnv: 'test', now: NOW });
    const first = await db.select({ id: articles.id }).from(articles).orderBy(articles.id);

    await seedDatabase(db, { nodeEnv: 'test', now: NOW });
    const second = await db.select({ id: articles.id }).from(articles).orderBy(articles.id);

    expect(second).toEqual(first);
  });
});
