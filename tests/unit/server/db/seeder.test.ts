import { describe, expect, it } from 'vitest';
import {
  assertSeedingAllowed,
  buildSeedArticles,
  SEED_AGGREGATOR_SOURCES,
  SEED_ARTICLE_COUNT,
  SEED_EXCERPT_LENGTH,
  SEED_MAX_POPULARITY,
  SEED_POPULARITY_SOURCES,
  SEED_TITLE_LENGTH,
} from '../../../../server/db/seeder';
import { SOURCES } from '../../../../shared/catalog/sources';
import { characterCount } from '../../../../shared/text/length';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const HOUR = 60 * 60 * 1000;
const batches = buildSeedArticles(NOW);
const items = batches.flatMap((batch) => batch.items.map((item) => ({ sourceId: batch.sourceId, ...item })));

describe('assertSeedingAllowed', () => {
  it('refuses NODE_ENV=production', () => {
    expect(() => {
      assertSeedingAllowed('production');
    }).toThrow(/NODE_ENV=production/);
  });

  it.each(['development', 'test'] as const)('allows NODE_ENV=%s', (nodeEnv) => {
    expect(() => {
      assertSeedingAllowed(nodeEnv);
    }).not.toThrow();
  });
});

describe('buildSeedArticles', () => {
  it('spreads 600 articles across the 18 sources of the catalog', () => {
    expect(items).toHaveLength(SEED_ARTICLE_COUNT);
    expect(batches.map((batch) => batch.sourceId)).toEqual(SOURCES.map((source) => source.id));
    for (const batch of batches) {
      expect(batch.items.length).toBeGreaterThanOrEqual(33);
    }
  });

  it('keeps titles within 20 to 150 characters and excerpts within 0 to 500 (ART-01)', () => {
    for (const item of items) {
      expect(characterCount(item.title)).toBeGreaterThanOrEqual(SEED_TITLE_LENGTH.min);
      expect(characterCount(item.title)).toBeLessThanOrEqual(SEED_TITLE_LENGTH.max);
      expect(item.title).toBe(item.title.trim());
      if (item.excerpt !== null) {
        expect(characterCount(item.excerpt)).toBeLessThanOrEqual(SEED_EXCERPT_LENGTH.max);
        expect(item.excerpt).toMatch(/^\S.*\.$/su);
      }
    }
    expect(items.some((item) => item.excerpt === null)).toBe(true);
    expect(items.some((item) => item.excerpt !== null && characterCount(item.excerpt) > 400)).toBe(true);
  });

  it('spreads publication dates over 90 days, 40% of them within the last 72 hours', () => {
    const recent = items.filter((item) => item.publishedAt.getTime() >= NOW.getTime() - 72 * HOUR);
    expect(recent).toHaveLength(SEED_ARTICLE_COUNT * 0.4);
    for (const item of items) {
      expect(item.publishedAt.getTime()).toBeGreaterThanOrEqual(NOW.getTime() - 90 * 24 * HOUR);
      expect(item.publishedAt.getTime()).toBeLessThanOrEqual(NOW.getTime());
    }
  });

  it('uses example.com URLs, with discussion links on aggregator sources only (SRC-05)', () => {
    for (const item of items) {
      expect(item.url).toMatch(new RegExp(`^https://example\\.com/${item.sourceId}/[a-z0-9-]+$`));
      if (SEED_AGGREGATOR_SOURCES.has(item.sourceId)) {
        expect(item.discussionUrl).toMatch(new RegExp(`^https://example\\.com/${item.sourceId}/discussions/`));
      } else {
        expect(item.discussionUrl).toBeNull();
      }
    }
    expect(new Set(items.map((item) => item.url)).size).toBe(SEED_ARTICLE_COUNT);
  });

  it('gives a popularity to the articles of the sources that expose one, and to them only (ART-09)', () => {
    for (const item of items) {
      if (SEED_POPULARITY_SOURCES.has(item.sourceId)) {
        expect(Number.isInteger(item.popularity)).toBe(true);
        expect(item.popularity).toBeGreaterThanOrEqual(0);
        expect(item.popularity).toBeLessThanOrEqual(SEED_MAX_POPULARITY);
      } else {
        expect(item.popularity).toBeNull();
      }
    }
    for (const sourceId of SEED_POPULARITY_SOURCES) {
      const values = new Set(items.filter((item) => item.sourceId === sourceId).map((item) => item.popularity));
      expect(values.size).toBeGreaterThan(10);
    }
  });

  it('writes the same text on every run', () => {
    expect(buildSeedArticles(NOW)).toEqual(batches);
  });
});
