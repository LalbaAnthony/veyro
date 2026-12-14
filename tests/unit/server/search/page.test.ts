import { describe, expect, it } from 'vitest';
import { searchSourceIds } from '../../../../server/search/page';
import { SOURCES } from '../../../../shared/catalog/sources';

describe('searchSourceIds (SEARCH-04, SRC-06)', () => {
  it('keeps every catalog source without a filter', () => {
    expect(searchSourceIds({})).toEqual(SOURCES.map((source) => source.id));
    expect(searchSourceIds({ sources: [], themes: [] })).toEqual(SOURCES.map((source) => source.id));
  });

  it('keeps the chosen sources, in catalog order, ignoring unknown identifiers', () => {
    expect(searchSourceIds({ sources: ['linuxfr', 'removed-source', 'lobsters'] })).toEqual(['lobsters', 'linuxfr']);
    expect(searchSourceIds({ sources: ['removed-source'] })).toEqual([]);
  });

  it('keeps the sources that carry at least one of the chosen themes', () => {
    expect(searchSourceIds({ themes: ['ai'] })).toEqual(['simon-willison']);
    expect(searchSourceIds({ themes: ['security', 'oss'] })).toEqual(['journal-du-hacker', 'linuxfr', 'cert-fr', 'krebs-on-security', 'wordpress-news']);
  });

  it('keeps the sources that pass both filters', () => {
    expect(searchSourceIds({ sources: ['hacker-news', 'korben', 'cert-fr'], themes: ['news'] })).toEqual(['hacker-news', 'korben']);
  });
});
