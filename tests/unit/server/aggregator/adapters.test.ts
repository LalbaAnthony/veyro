import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ADAPTERS } from '../../../../server/aggregator/adapters';
import { MAX_EXCERPT_LENGTH, normalizeFeedItem } from '../../../../server/aggregator/normalize';
import { REGISTRY } from '../../../../server/sources/registry';
import type { RegistryEntry } from '../../../../server/types/aggregator';
import { characterCount } from '../../../../shared/text/length';

// The fixtures are real responses, recorded on 2026-12-10.
const NOW = new Date('2026-12-11T00:00:00.000Z');
const YEAR = 365 * 24 * 60 * 60 * 1000;
// Markup left in the text. A tag name may remain as legitimate text, such as "<video>" in an article
// about that element, escaped twice by the source.
const MARKUP = /<\/?(?:p|a|br|div|span|img|strong|em|ul|ol|li|figure|code|pre|blockquote|h[1-6])\b[^>]*>|&(?:[a-z]+|#\d+|#x[\da-f]+);/i;

function collect(entry: RegistryEntry) {
  const body = readFileSync(new URL(`../../../fixtures/sources/${entry.sourceId}.xml`, import.meta.url), 'utf8');
  const parsed = ADAPTERS[entry.adapter](body);
  const articles = parsed.items.map((item) => normalizeFeedItem(item, { baseUrl: entry.endpoint, now: NOW }));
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

  it('reads every item (SRC-04)', () => {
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
