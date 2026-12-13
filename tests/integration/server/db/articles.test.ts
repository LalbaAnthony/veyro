import { asc, eq, sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { insertSourceArticles } from '../../../../server/db/articles';
import { articles } from '../../../../server/db/schema';
import type { ArticleInput } from '../../../../server/types/article';
import { buildMatchText } from '../../../../shared/text/keywords';
import { identifyArticleUrl } from '../../../../shared/text/url';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
const { db } = connection;

afterAll(() => connection.close());
beforeEach(() => resetTestDatabase(db));

function item(overrides: Partial<ArticleInput> = {}): ArticleInput {
  return {
    url: 'https://example.com/post',
    discussionUrl: null,
    title: 'A title',
    excerpt: 'An excerpt',
    publishedAt: new Date('2026-12-01T10:00:00.000Z'),
    popularity: null,
    ...overrides,
  };
}

async function idOf(url: string): Promise<string> {
  const identity = await identifyArticleUrl(url);
  if (identity === null) {
    throw new Error(`${url} is not an article URL`);
  }
  return identity.id;
}

async function matchingIds(configuration: 'english' | 'french', query: string): Promise<string[]> {
  const rows = await db
    .select({ id: articles.id })
    .from(articles)
    .where(sql`${articles.searchVector} @@ websearch_to_tsquery(${configuration}::regconfig, unaccent(${query}))`);
  return rows.map((row) => row.id);
}

describe('insertSourceArticles', () => {
  it('stores an article under the identifier of its normalized URL (ART-04)', async () => {
    const url = 'https://www.example.com/post/?utm_source=feed#comments';
    const result = await insertSourceArticles(db, 'hacker-news', [
      item({ url, discussionUrl: 'https://news.ycombinator.com/item?id=1&utm_medium=rss', title: 'Title', excerpt: 'Café crème' }),
    ]);

    expect(result).toEqual({ inserted: 1, skipped: 0 });
    const [row] = await db.select().from(articles);
    expect(row).toMatchObject({
      id: await idOf(url),
      url: 'https://www.example.com/post/',
      discussionUrl: 'https://news.ycombinator.com/item?id=1',
      sourceId: 'hacker-news',
      language: 'en',
      title: 'Title',
      excerpt: 'Café crème',
      publishedAt: new Date('2026-12-01T10:00:00.000Z'),
      matchText: buildMatchText('Title', 'Café crème'),
    });
  });

  it('ignores a duplicate URL from another source entirely and keeps the first one (ART-03)', async () => {
    await insertSourceArticles(db, 'hacker-news', [
      item({ url: 'https://www.example.com/post?utm_source=hn', discussionUrl: 'https://news.ycombinator.com/item?id=1', title: 'First' }),
    ]);
    const result = await insertSourceArticles(db, 'lobsters', [
      item({ url: 'http://example.com/post/', discussionUrl: 'https://lobste.rs/s/abc', title: 'Second' }),
    ]);

    expect(result).toEqual({ inserted: 0, skipped: 1 });
    const rows = await db.select().from(articles);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      sourceId: 'hacker-news',
      title: 'First',
      discussionUrl: 'https://news.ycombinator.com/item?id=1',
    });
  });

  it('stores the popularity of an item (ART-09)', async () => {
    await insertSourceArticles(db, 'hacker-news', [item({ popularity: 312 })]);

    const [row] = await db.select({ popularity: articles.popularity }).from(articles);
    expect(row?.popularity).toBe(312);
  });

  it('refreshes the popularity of an article its own source exposes again (ART-09)', async () => {
    await insertSourceArticles(db, 'hacker-news', [item({ popularity: 260, title: 'First' })]);

    const result = await insertSourceArticles(db, 'hacker-news', [item({ popularity: 512, title: 'Edited' })]);

    expect(result).toEqual({ inserted: 0, skipped: 1 });
    const rows = await db.select({ title: articles.title, popularity: articles.popularity }).from(articles);
    expect(rows).toEqual([{ title: 'First', popularity: 512 }]);
  });

  it('gives a popularity to an article stored without one when its source exposes one (ART-09)', async () => {
    await insertSourceArticles(db, 'ars-technica', [item({ popularity: null })]);
    await insertSourceArticles(db, 'ars-technica', [item({ popularity: 4 })]);

    const [row] = await db.select({ popularity: articles.popularity }).from(articles);
    expect(row?.popularity).toBe(4);
  });

  it('keeps the last popularity read when the source no longer exposes one (ART-09)', async () => {
    await insertSourceArticles(db, 'lobsters', [item({ popularity: 40 })]);
    await insertSourceArticles(db, 'lobsters', [item({ popularity: null })]);

    const [row] = await db.select({ popularity: articles.popularity }).from(articles);
    expect(row?.popularity).toBe(40);
  });

  it('ignores the popularity of a duplicate from another source (ART-03, ART-09)', async () => {
    await insertSourceArticles(db, 'hacker-news', [item({ popularity: 260 })]);
    await insertSourceArticles(db, 'lobsters', [item({ url: 'http://example.com/post/', popularity: 75 })]);

    const rows = await db.select({ sourceId: articles.sourceId, popularity: articles.popularity }).from(articles);
    expect(rows).toEqual([{ sourceId: 'hacker-news', popularity: 260 }]);
  });

  it('stores an item whose popularity the column cannot hold without popularity (ART-09)', async () => {
    const result = await insertSourceArticles(db, 'dev-community', [
      item({ url: 'https://example.com/negative', popularity: -1 }),
      item({ url: 'https://example.com/fraction', popularity: 2.5 }),
      item({ url: 'https://example.com/too-large', popularity: 2 ** 31 }),
      item({ url: 'https://example.com/largest', popularity: 2 ** 31 - 1 }),
    ]);

    expect(result).toEqual({ inserted: 4, skipped: 0 });
    const rows = await db.select({ url: articles.url, popularity: articles.popularity }).from(articles).orderBy(asc(articles.url));
    expect(rows).toEqual([
      { url: 'https://example.com/fraction', popularity: null },
      { url: 'https://example.com/largest', popularity: 2 ** 31 - 1 },
      { url: 'https://example.com/negative', popularity: null },
      { url: 'https://example.com/too-large', popularity: null },
    ]);
  });

  it('keeps the first of two items with the same URL in one batch (ART-03)', async () => {
    const result = await insertSourceArticles(db, 'lobsters', [
      item({ url: 'https://example.com/a', title: 'First' }),
      item({ url: 'https://example.com/a?utm_campaign=x', title: 'Second' }),
    ]);

    expect(result).toEqual({ inserted: 1, skipped: 1 });
    const rows = await db.select({ title: articles.title }).from(articles);
    expect(rows).toEqual([{ title: 'First' }]);
  });

  it('fills search_vector with the title weighted A and the excerpt weighted B', async () => {
    await insertSourceArticles(db, 'ars-technica', [
      item({ title: 'Kubernetes clusters', excerpt: 'Scaling databases' }),
    ]);

    const [row] = await db.select({ searchVector: articles.searchVector }).from(articles);
    expect(row?.searchVector).toBe("'cluster':2A 'databas':4B 'kubernet':1A 'scale':3B");
  });

  it('indexes an English source with the english configuration', async () => {
    await insertSourceArticles(db, 'ars-technica', [item({ title: 'Scaling clusters', excerpt: null })]);
    const id = await idOf('https://example.com/post');

    expect(await matchingIds('english', 'scaled cluster')).toEqual([id]);
  });

  it('indexes a French source with the french configuration, accents removed', async () => {
    await insertSourceArticles(db, 'linuxfr', [
      item({ title: 'Les développeuses déploient', excerpt: 'Une nouvelle compilation du noyau' }),
    ]);
    const id = await idOf('https://example.com/post');

    expect(await matchingIds('french', 'développeuse')).toEqual([id]);
    expect(await matchingIds('french', 'compilations')).toEqual([id]);
    const [row] = await db.select({ language: articles.language, searchVector: articles.searchVector }).from(articles);
    expect(row?.language).toBe('fr');
    // French stop words, which the english configuration would keep.
    expect(row?.searchVector).not.toMatch(/'(les|une|du)'/);
  });

  it('skips items with a non-http(s) URL or out-of-bounds text (ART-01)', async () => {
    const result = await insertSourceArticles(db, 'korben', [
      item({ url: 'https://example.com/longest', title: '😀'.repeat(300), excerpt: 'é'.repeat(500) }),
      item({ url: 'https://example.com/shortest', title: 'T', excerpt: null }),
      item({ url: 'javascript:alert(1)' }),
      item({ url: 'ftp://example.com/file' }),
      item({ url: 'https://example.com/empty-title', title: '' }),
      item({ url: 'https://example.com/long-title', title: 'a'.repeat(301) }),
      item({ url: 'https://example.com/long-excerpt', excerpt: 'a'.repeat(501) }),
    ]);

    expect(result).toEqual({ inserted: 2, skipped: 5 });
    const rows = await db.select({ url: articles.url }).from(articles).orderBy(asc(articles.url));
    expect(rows).toEqual([{ url: 'https://example.com/longest' }, { url: 'https://example.com/shortest' }]);
  });

  it('drops a discussion link that is not http(s) (SRC-05)', async () => {
    await insertSourceArticles(db, 'hacker-news', [item({ discussionUrl: 'javascript:alert(1)' })]);

    const [row] = await db.select({ discussionUrl: articles.discussionUrl }).from(articles);
    expect(row?.discussionUrl).toBeNull();
  });

  it('rejects a source that is not in the catalog (SRC-06)', async () => {
    await expect(insertSourceArticles(db, 'unknown-source', [item()])).rejects.toThrow(/Unknown source "unknown-source"/);
  });

  it('inserts more items than one statement holds', async () => {
    const items = Array.from({ length: 1201 }, (_, index) => item({ url: `https://example.com/post/${index}` }));

    expect(await insertSourceArticles(db, 'infoq', items)).toEqual({ inserted: 1201, skipped: 0 });
    expect(await db.$count(articles, eq(articles.sourceId, 'infoq'))).toBe(1201);
  });

  it('does nothing for an empty batch', async () => {
    expect(await insertSourceArticles(db, 'infoq', [])).toEqual({ inserted: 0, skipped: 0 });
  });
});
