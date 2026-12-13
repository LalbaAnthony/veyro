import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { insertSourceArticles } from '../../../../server/db/articles';
import { articles } from '../../../../server/db/schema';
import { readSearchPage } from '../../../../server/search/page';
import type { SearchQuery, SearchResponse } from '../../../../shared/types/api';
import type { SourceId } from '../../../../shared/types/catalog';
import { SEARCH_PAGE_SIZE } from '../../../../shared/validation/api';
import { insertArticles } from '../../support/articles';
import { connectTestDatabase, resetTestDatabase } from '../../support/database';

const connection = connectTestDatabase();
const { db } = connection;
const NOW = new Date('2026-12-11T00:00:00.000Z');
const HOUR = 60 * 60 * 1000;

afterAll(() => connection.close());
beforeEach(() => resetTestDatabase(db));

function hoursAgo(hours: number): Date {
  return new Date(NOW.getTime() - hours * HOUR);
}

function search(q: string, filters: Partial<Omit<SearchQuery, 'q'>> = {}): Promise<SearchResponse> {
  return readSearchPage(db, { q, page: 1, ...filters });
}

function titlesOf(page: SearchResponse): string[] {
  return page.articles.map((article) => article.title);
}

// One article per title, from the given source, the first one the most recent.
async function insertTitles(sourceId: SourceId, titles: readonly string[]): Promise<void> {
  await insertArticles(
    db,
    titles.map((title, index) => ({ sourceId, title, publishedAt: hoursAgo(index + 1) })),
  );
}

// `count` articles of the same source that all match "kernel", from the most recent.
async function insertMatches(sourceId: SourceId, count: number): Promise<void> {
  const result = await insertSourceArticles(
    db,
    sourceId,
    Array.from({ length: count }, (_value, index) => ({
      url: `https://example.com/kernel/${index}`,
      discussionUrl: null,
      title: `Kernel release ${index}`,
      excerpt: null,
      publishedAt: hoursAgo(index + 1),
      popularity: null,
    })),
  );
  if (result.inserted !== count) {
    throw new Error(`${count - result.inserted} articles were not inserted.`);
  }
}

describe('search matching (SEARCH-01)', () => {
  it('recognizes the variants of a French word in a French article', async () => {
    await insertTitles('linuxfr', ['Les conteneurs sont arrivés', 'Une nouvelle version du noyau']);

    expect(titlesOf(await search('conteneur'))).toEqual(['Les conteneurs sont arrivés']);
  });

  it('recognizes the variants of an English word in an English article', async () => {
    await insertTitles('lobsters', ['Running servers at home', 'A new kernel release']);

    expect(titlesOf(await search('run server'))).toEqual(['Running servers at home']);
  });

  it('ignores case and accents', async () => {
    await insertTitles('cert-fr', ['Vulnérabilité dans le noyau Linux']);

    for (const q of ['vulnerabilite', 'VULNÉRABILITÉ', 'Vulnerabilités']) {
      expect(titlesOf(await search(q))).toEqual(['Vulnérabilité dans le noyau Linux']);
    }
  });

  it('searches the excerpt as well as the title', async () => {
    await insertArticles(db, [{ sourceId: 'lobsters', title: 'Weekly notes', excerpt: 'About the scheduler of the kernel.', publishedAt: hoursAgo(1) }]);

    expect(titlesOf(await search('scheduler'))).toEqual(['Weekly notes']);
  });

  it('finds articles in both languages for a word they share', async () => {
    await insertTitles('linuxfr', ['Rust dans le noyau']);
    await insertTitles('lobsters', ['Rust in the kernel']);

    expect(titlesOf(await search('rust')).toSorted()).toEqual(['Rust dans le noyau', 'Rust in the kernel']);
  });

  it('returns nothing for a query made only of stop words', async () => {
    await insertTitles('lobsters', ['The kernel and the scheduler']);

    expect(titlesOf(await search('the and'))).toEqual([]);
  });
});

describe('search syntax (SEARCH-02)', () => {
  it('requires every word', async () => {
    await insertTitles('lobsters', ['Rust in the kernel', 'Rust for the web', 'The kernel scheduler']);

    expect(titlesOf(await search('rust kernel'))).toEqual(['Rust in the kernel']);
  });

  it('matches a quoted phrase only with its words in order', async () => {
    await insertTitles('lobsters', ['Container security in the cloud', 'Security of a container']);

    expect(titlesOf(await search('"container security"'))).toEqual(['Container security in the cloud']);
  });

  it('excludes a word preceded by a minus sign, in English and in French articles', async () => {
    await insertTitles('lobsters', ['Container security in the cloud', 'Cloud costs explained']);
    await insertTitles('linuxfr', ['La sécurité du cloud', 'Le cloud souverain']);

    expect(titlesOf(await search('cloud -security')).toSorted()).toEqual(['Cloud costs explained', 'La sécurité du cloud', 'Le cloud souverain']);
    expect(titlesOf(await search('cloud -sécurité')).toSorted()).toEqual(['Cloud costs explained', 'Container security in the cloud', 'Le cloud souverain']);
  });

  it('matches either word around "or"', async () => {
    await insertTitles('lobsters', ['Rust in the kernel', 'Zig for the web', 'Go generics']);

    expect(titlesOf(await search('rust or zig')).toSorted()).toEqual(['Rust in the kernel', 'Zig for the web']);
  });
});

describe('search order (SEARCH-03)', () => {
  it('ranks a match in the title above a match in the excerpt, whatever the date', async () => {
    await insertArticles(db, [
      { sourceId: 'lobsters', title: 'Weekly notes', excerpt: 'A word about the kernel.', publishedAt: hoursAgo(1) },
      { sourceId: 'lobsters', title: 'The kernel', excerpt: null, publishedAt: hoursAgo(48) },
    ]);

    expect(titlesOf(await search('kernel'))).toEqual(['The kernel', 'Weekly notes']);
  });

  it('puts the most recent article first at equal relevance', async () => {
    await insertArticles(db, [
      { sourceId: 'lobsters', title: 'Kernel news', publishedAt: hoursAgo(30) },
      { sourceId: 'hacker-news', title: 'Kernel news', publishedAt: hoursAgo(2) },
      { sourceId: 'github-blog', title: 'Kernel news', publishedAt: hoursAgo(10) },
    ]);

    expect((await search('kernel')).articles.map((article) => article.sourceId)).toEqual(['hacker-news', 'github-blog', 'lobsters']);
  });
});

describe('search filters (SEARCH-04)', () => {
  beforeEach(async () => {
    // hacker-news: en, dev and news; linuxfr: fr, oss; cert-fr: fr, security; krebs-on-security: en, security.
    for (const sourceId of ['hacker-news', 'linuxfr', 'cert-fr', 'krebs-on-security'] as const) {
      await insertArticles(db, [{ sourceId, title: `Linux ${sourceId}`, publishedAt: hoursAgo(1) }]);
    }
  });

  async function sourcesOf(filters: Partial<Omit<SearchQuery, 'q'>>): Promise<string[]> {
    return (await search('linux', filters)).articles.map((article) => article.sourceId).toSorted();
  }

  it('keeps the chosen sources', async () => {
    expect(await sourcesOf({ sources: ['linuxfr', 'cert-fr'] })).toEqual(['cert-fr', 'linuxfr']);
  });

  it('keeps the chosen language', async () => {
    expect(await sourcesOf({ language: 'en' })).toEqual(['hacker-news', 'krebs-on-security']);
    expect(await sourcesOf({ language: 'fr' })).toEqual(['cert-fr', 'linuxfr']);
  });

  it('keeps the sources that carry at least one of the chosen themes', async () => {
    expect(await sourcesOf({ themes: ['news'] })).toEqual(['hacker-news']);
    expect(await sourcesOf({ themes: ['security', 'oss'] })).toEqual(['cert-fr', 'krebs-on-security', 'linuxfr']);
  });

  it('combines the filters', async () => {
    expect(await sourcesOf({ themes: ['security'], language: 'en' })).toEqual(['krebs-on-security']);
    expect(await sourcesOf({ sources: ['hacker-news', 'cert-fr'], themes: ['security'] })).toEqual(['cert-fr']);
    expect(await sourcesOf({ sources: ['hacker-news'], language: 'fr' })).toEqual([]);
  });

  it('treats an empty list as no filter and ignores unknown identifiers', async () => {
    expect(await sourcesOf({ sources: [], themes: [] })).toEqual(['cert-fr', 'hacker-news', 'krebs-on-security', 'linuxfr']);
    expect(await sourcesOf({ sources: ['linuxfr', 'unknown-source'], themes: ['oss', 'unknown-theme'] })).toEqual(['linuxfr']);
    expect(await sourcesOf({ sources: ['unknown-source'] })).toEqual([]);
  });
});

describe('search scope', () => {
  it('searches the whole database, whatever the preferences of the client (SEARCH-05)', async () => {
    // Nothing else than the query and the filters reaches the search: no preference, no seen article.
    await insertTitles('the-verge', ['Crypto kernel news']);

    expect(titlesOf(await search('kernel'))).toEqual(['Crypto kernel news']);
  });

  it('never returns an article of a source removed from the catalog (SRC-06)', async () => {
    const [removed] = await insertArticles(db, [{ sourceId: 'lobsters', title: 'Kernel news', publishedAt: hoursAgo(1) }]);
    await insertTitles('hacker-news', ['Kernel release']);
    if (removed === undefined) {
      throw new Error('The article was not inserted.');
    }
    await db.update(articles).set({ sourceId: 'removed-source' }).where(eq(articles.id, removed));

    expect(titlesOf(await search('kernel'))).toEqual(['Kernel release']);
  });
});

describe('search pages (SEARCH-06)', () => {
  it('returns pages of 20 without duplicate or gap', async () => {
    await insertMatches('lobsters', 45);

    const pages = [await search('kernel'), await search('kernel', { page: 2 }), await search('kernel', { page: 3 })];

    expect(pages.map((page) => [page.page, page.articles.length, page.hasMore])).toEqual([
      [1, SEARCH_PAGE_SIZE, true],
      [2, SEARCH_PAGE_SIZE, true],
      [3, 5, false],
    ]);
    const titles = pages.flatMap(titlesOf);
    expect(titles).toEqual(Array.from({ length: 45 }, (_value, index) => `Kernel release ${index}`));
  });

  it('has no more results after an exactly full last page', async () => {
    await insertMatches('lobsters', SEARCH_PAGE_SIZE);

    expect((await search('kernel')).hasMore).toBe(false);
  });

  it('stops at 500 results, on page 25', async () => {
    await insertMatches('lobsters', 25 * SEARCH_PAGE_SIZE + 1);

    expect((await search('kernel', { page: 24 })).hasMore).toBe(true);
    const last = await search('kernel', { page: 25 });
    expect(last.articles).toHaveLength(SEARCH_PAGE_SIZE);
    expect(last.hasMore).toBe(false);
  });
});
