import { describe, expect, it } from 'vitest';
import { endpointAt, REGISTRY } from '../../../../server/sources/registry';
import { findSource, SOURCES } from '../../../../shared/catalog/sources';
import type { FeedAdapter } from '../../../../server/types/aggregator';
import type { AccessType } from '../../../../shared/types/catalog';

const NOW = new Date('2026-12-11T00:00:00.000Z');

const ACCESS = {
  rss: 'rss',
  atom: 'atom',
  'hn-algolia': 'api',
  lobsters: 'api',
  forem: 'api',
} as const satisfies Record<FeedAdapter, AccessType>;

describe('REGISTRY', () => {
  it('covers every source of the catalog, once each (SRC-01)', () => {
    const ids = REGISTRY.map((entry) => entry.sourceId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.toSorted()).toEqual(SOURCES.map((source) => source.id).toSorted());
    for (const entry of REGISTRY) {
      expect(findSource(entry.sourceId)?.access).toBe(ACCESS[entry.adapter]);
    }
  });

  it('polls over HTTPS at most once an hour (AGG-02)', () => {
    for (const entry of REGISTRY) {
      expect(new URL(endpointAt(entry, NOW)).protocol).toBe('https:');
      expect(entry.minIntervalMinutes).toBeGreaterThanOrEqual(60);
    }
  });

  it('never lists two sources on the same host', () => {
    const hosts = REGISTRY.map((entry) => new URL(endpointAt(entry, NOW)).host);
    expect(new Set(hosts).size).toBe(hosts.length);
  });

  it('asks Algolia for the Hacker News stories of at least 250 points from the last 72 hours (SRC-02)', () => {
    const hackerNews = REGISTRY.find((entry) => entry.sourceId === 'hacker-news');
    if (hackerNews === undefined) {
      throw new Error('hacker-news is not in the registry');
    }
    const url = new URL(endpointAt(hackerNews, NOW));
    const since = Math.floor(NOW.getTime() / 1000) - 72 * 60 * 60;

    expect(`${url.origin}${url.pathname}`).toBe('https://hn.algolia.com/api/v1/search_by_date');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      tags: 'story',
      numericFilters: `points>=250,created_at_i>${since}`,
      hitsPerPage: '100',
    });
  });
});
