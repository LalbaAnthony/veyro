import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ADAPTERS } from '../../../../server/aggregator/adapters';
import { MAX_EXCERPT_LENGTH, normalizeFeedItem } from '../../../../server/aggregator/normalize';
import { endpointAt, REGISTRY } from '../../../../server/sources/registry';
import type { RegistryEntry } from '../../../../server/types/aggregator';
import { characterCount } from '../../../../shared/text/length';

// The fixtures are real responses, recorded on 2026-12-10, wordpress-news on 2026-12-14.
const NOW = new Date('2026-12-11T00:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const YEAR = 365 * 24 * HOUR;
// Markup left in the text. A tag name may remain as legitimate text, such as "<video>" in an article
// about that element, escaped twice by the source.
const MARKUP = /<\/?(?:p|a|br|div|span|img|strong|em|ul|ol|li|figure|code|pre|blockquote|h[1-6])\b[^>]*>|&(?:[a-z]+|#\d+|#x[\da-f]+);/i;
const HN_ITEM_PAGE = /^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/;
// Sources whose recorded response carries a count of votes or comments (ART-09).
const POPULARITY_SOURCES: ReadonlySet<string> = new Set(['hacker-news', 'lobsters', 'dev-community', 'ars-technica', 'krebs-on-security']);

function fixtureOf(entry: RegistryEntry): string {
  const extension = entry.adapter === 'rss' || entry.adapter === 'atom' ? 'xml' : 'json';
  return readFileSync(new URL(`../../../fixtures/sources/${entry.sourceId}.${extension}`, import.meta.url), 'utf8');
}

function collect(entry: RegistryEntry, now = NOW, body = fixtureOf(entry)) {
  const parsed = ADAPTERS[entry.adapter](body, now);
  const articles = parsed.items.map((item) => normalizeFeedItem(item, { baseUrl: endpointAt(entry, now), now }));
  return { parsed, articles: articles.filter((article) => article !== null), rejected: articles.filter((article) => article === null).length };
}

function entryOf(sourceId: string): RegistryEntry {
  const entry = REGISTRY.find((candidate) => candidate.sourceId === sourceId);
  if (entry === undefined) {
    throw new Error(`${sourceId} is not in the registry`);
  }
  return entry;
}

describe.each(REGISTRY)('$adapter adapter on the recorded response of $sourceId', (entry) => {
  const { parsed, articles, rejected } = collect(entry);

  it('reads every item', () => {
    expect(parsed.items.length).toBeGreaterThan(0);
    expect(parsed.invalid).toBe(0);
    expect(rejected).toBe(0);
  });

  it('produces plain text: tags stripped, entities decoded (ART-01)', () => {
    for (const article of articles) {
      expect(article.title).not.toMatch(MARKUP);
      expect(article.title).toBe(article.title.trim());
      if (article.excerpt !== null) {
        expect(article.excerpt).not.toMatch(MARKUP);
        expect(characterCount(article.excerpt)).toBeLessThanOrEqual(MAX_EXCERPT_LENGTH);
      }
    }
  });

  it('links to the original over http(s) (ART-01)', () => {
    for (const article of articles) {
      expect(new URL(article.url).protocol).toMatch(/^https?:$/);
    }
  });

  it(`${POPULARITY_SOURCES.has(entry.sourceId) ? 'reads' : 'finds no'} popularity on every item (ART-09)`, () => {
    for (const article of articles) {
      if (POPULARITY_SOURCES.has(entry.sourceId)) {
        expect(Number.isInteger(article.popularity)).toBe(true);
        expect(article.popularity).toBeGreaterThanOrEqual(0);
      } else {
        expect(article.popularity).toBeNull();
      }
    }
  });

  it('keeps the publication date of the source (ART-02)', () => {
    for (const article of articles) {
      expect(article.publishedAt.getTime()).toBeLessThanOrEqual(NOW.getTime());
      expect(article.publishedAt.getTime()).toBeGreaterThan(NOW.getTime() - YEAR);
    }
  });
});

describe('source-specific mappings', () => {
  it('links Journal du Hacker items to the external article and to the discussion (SRC-05)', () => {
    const { articles } = collect(entryOf('journal-du-hacker'));
    for (const article of articles) {
      expect(article.discussionUrl).toMatch(/^https:\/\/www\.journalduhacker\.net\/s\//);
    }
    expect(articles.some((article) => !article.url.startsWith('https://www.journalduhacker.net/'))).toBe(true);
  });

  it('reads The Register as RSS despite its .atom endpoint (SRC-04)', () => {
    expect(entryOf('the-register')).toMatchObject({ endpoint: 'https://www.theregister.com/headlines.atom', adapter: 'rss' });
    expect(collect(entryOf('the-register')).articles.length).toBeGreaterThan(0);
  });

  it('reads The Verge as Atom despite its rss path (SRC-04)', () => {
    expect(entryOf('the-verge')).toMatchObject({ endpoint: 'https://www.theverge.com/rss/index.xml', adapter: 'atom' });
    expect(collect(entryOf('the-verge')).articles.length).toBeGreaterThan(0);
  });

  it('reads the comments of Ars Technica and Krebs on Security as their popularity (ART-09)', () => {
    expect(collect(entryOf('ars-technica')).articles[0]?.popularity).toBe(94);
    expect(collect(entryOf('krebs-on-security')).articles.map((article) => article.popularity)).toContain(47);
  });

  it('decodes numeric character references before stripping the tags', () => {
    const { parsed, articles } = collect(entryOf('journal-du-hacker'));
    expect(parsed.items.some((item) => item.summaryHtml?.startsWith('<p><a href=') === true)).toBe(true);
    expect(articles.every((article) => article.excerpt === null || !article.excerpt.includes('<'))).toBe(true);
  });

  it('keeps text escaped twice by the source as text', () => {
    const { articles } = collect(entryOf('linuxfr'));
    expect(articles.some((article) => article.excerpt?.includes("les couleurs d'une <video> et") === true)).toBe(true);
  });

  it('falls back to the content when an item has no summary', () => {
    const { parsed, articles } = collect(entryOf('linuxfr'));
    expect(parsed.items.every((item) => item.summaryHtml === null && item.contentHtml !== null)).toBe(true);
    expect(articles.every((article) => article.excerpt !== null)).toBe(true);
  });
});

describe('Hacker News adapter', () => {
  const HN = entryOf('hacker-news');
  // The end of the 72-hour window of the recorded query.
  const RECORDED_AT = new Date('2026-12-10T15:57:00.000Z');

  function hit(id: number, points: number, hoursAgo: number) {
    const created = new Date(NOW.getTime() - hoursAgo * HOUR);
    return { objectID: String(id), title: `Story ${id}`, url: `https://example.com/${id}`, points, created_at: created.toISOString(), created_at_i: Math.floor(created.getTime() / 1000) };
  }

  it('reads the points of a story as its popularity (ART-09)', () => {
    const body = JSON.stringify({ hits: [hit(1, 1635, 1)] });
    expect(collect(HN, NOW, body).articles[0]?.popularity).toBe(1635);
  });

  it('keeps every story of the recorded response (SRC-02)', () => {
    expect(collect(HN, RECORDED_AT).parsed.items).toHaveLength(55);
  });

  it('collects only the stories of at least 250 points from the last 72 hours (SRC-02)', () => {
    const body = JSON.stringify({ hits: [hit(1, 250, 1), hit(2, 249, 1), hit(3, 4000, 71), hit(4, 4000, 73)] });
    expect(collect(HN, NOW, body).articles.map((article) => article.title)).toEqual(['Story 1', 'Story 3']);
  });

  it('links a story to the submitted article and to its discussion page (SRC-05)', () => {
    const linked = collect(HN, RECORDED_AT).articles.filter((article) => article.discussionUrl !== null);
    expect(linked.length).toBeGreaterThan(0);
    for (const article of linked) {
      expect(article.discussionUrl).toMatch(HN_ITEM_PAGE);
      expect(article.url).not.toMatch(HN_ITEM_PAGE);
    }
  });

  it('points an Ask HN item to its discussion page, without a separate discussion link (SRC-05)', () => {
    const ask = collect(HN, RECORDED_AT).articles.find((article) => article.title === 'Ask HN: What are the best resources/examples for writing well?');
    expect(ask?.url).toMatch(HN_ITEM_PAGE);
    expect(ask?.discussionUrl).toBeNull();
    expect(ask?.excerpt).toMatch(/^In this age of AI/);
  });
});

describe('Lobsters adapter', () => {
  const LOBSTERS = entryOf('lobsters');

  it('links a story to the submitted article and to its discussion page (SRC-05)', () => {
    for (const article of collect(LOBSTERS).articles) {
      expect(article.discussionUrl).toMatch(/^https:\/\/lobste\.rs\/s\/\w+\//);
      expect(article.url).not.toMatch(/^https:\/\/lobste\.rs\//);
    }
  });

  it('points a text post to its discussion page, without a separate discussion link (SRC-05)', () => {
    const body = JSON.stringify([
      {
        title: 'Is <div> soup & co still a thing?',
        url: '',
        comments_url: 'https://lobste.rs/s/abc123/is_div_soup',
        description: '<p>Asking for a friend.</p>',
        created_at: '2026-12-09T14:45:37.910-06:00',
      },
    ]);

    expect(collect(LOBSTERS, NOW, body).articles).toEqual([
      {
        url: 'https://lobste.rs/s/abc123/is_div_soup',
        discussionUrl: null,
        title: 'Is <div> soup & co still a thing?',
        excerpt: 'Asking for a friend.',
        publishedAt: new Date('2026-12-09T20:45:37.910Z'),
        popularity: null,
      },
    ]);
  });

  it('reads the score of a story as its popularity, and none without a score (ART-09)', () => {
    const story = { title: 'Story', url: 'https://example.com/story', comments_url: 'https://lobste.rs/s/abc123/story', description: '', created_at: '2026-12-09T14:45:37.910-06:00' };
    const body = JSON.stringify([
      { ...story, score: 42 },
      { ...story, url: 'https://example.com/null', score: null },
      { ...story, url: 'https://example.com/text', score: 'many' },
    ]);
    expect(collect(LOBSTERS, NOW, body).articles.map((article) => article.popularity)).toEqual([42, null, null]);
  });
});

describe('DEV Community adapter', () => {
  const DEV = entryOf('dev-community');

  function article(id: number, reactions: number) {
    return { title: `Article ${id}`, url: `https://dev.to/someone/article-${id}`, description: 'Why <p> tags & me', published_timestamp: '2026-12-09T13:30:00Z', public_reactions_count: reactions };
  }

  it('collects only the articles with at least 50 reactions, which are their popularity (SRC-03, ART-09)', () => {
    expect(collect(DEV).parsed.items).toHaveLength(14);
    expect(collect(DEV, NOW, JSON.stringify([article(1, 49), article(2, 50)])).articles).toEqual([
      {
        url: 'https://dev.to/someone/article-2',
        discussionUrl: null,
        title: 'Article 2',
        excerpt: 'Why <p> tags & me',
        publishedAt: new Date('2026-12-09T13:30:00Z'),
        popularity: 50,
      },
    ]);
  });
});
