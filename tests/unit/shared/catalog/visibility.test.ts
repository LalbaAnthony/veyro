import { describe, expect, it } from 'vitest';
import { findSource, SOURCES } from '../../../../shared/catalog/sources';
import { isArticleVisible, isSourceVisible, visibleSourceIds } from '../../../../shared/catalog/visibility';
import type { FilterPreferences } from '../../../../shared/types/api';
import type { Source } from '../../../../shared/types/catalog';

const DEFAULTS = {
  disabledSources: [],
  disabledLanguages: [],
  disabledThemes: [],
  excludedKeywords: [],
} satisfies FilterPreferences;

function source(id: string): Source {
  const found = findSource(id);
  if (found === undefined) {
    throw new Error(`Unknown source ${id}`);
  }
  return found;
}

describe('source visibility (PREF-02 to PREF-04, PREF-06)', () => {
  it('shows every source with the default preferences (PREF-02, PREF-03, PREF-04)', () => {
    expect(visibleSourceIds(DEFAULTS)).toEqual(SOURCES.map((entry) => entry.id));
  });

  it('hides a disabled source and only that one (PREF-02)', () => {
    const visible = visibleSourceIds({ ...DEFAULTS, disabledSources: ['the-verge'] });
    expect(visible).not.toContain('the-verge');
    expect(visible).toHaveLength(SOURCES.length - 1);
  });

  it('hides the sources of a disabled language (PREF-03)', () => {
    const visible = visibleSourceIds({ ...DEFAULTS, disabledLanguages: ['fr'] });
    expect(visible).toEqual(SOURCES.filter((entry) => entry.language === 'en').map((entry) => entry.id));
  });

  it('shows a source as long as one of its themes is active (PREF-04)', () => {
    const hackerNews = source('hacker-news');
    expect(isSourceVisible(hackerNews, { ...DEFAULTS, disabledThemes: ['news'] })).toBe(true);
    expect(isSourceVisible(hackerNews, { ...DEFAULTS, disabledThemes: ['news', 'dev'] })).toBe(false);
  });

  it('hides LinuxFr but not Journal du Hacker when open source is disabled (PREF-04)', () => {
    const visible = visibleSourceIds({ ...DEFAULTS, disabledThemes: ['oss'] });
    expect(visible).not.toContain('linuxfr');
    expect(visible).toContain('journal-du-hacker');
  });

  it('ignores identifiers unknown to the catalog in the preferences', () => {
    expect(
      visibleSourceIds({ ...DEFAULTS, disabledSources: ['future-source'], disabledLanguages: ['de'], disabledThemes: ['games'] }),
    ).toHaveLength(SOURCES.length);
  });
});

describe('article visibility (PREF-06)', () => {
  const article = { sourceId: 'lobsters', title: 'Java 21 is out', excerpt: 'Virtual threads are stable.' };

  it('shows an article of a visible source without any excluded keyword', () => {
    expect(isArticleVisible(article, DEFAULTS)).toBe(true);
  });

  it('hides an article of a source hidden by the preferences', () => {
    expect(isArticleVisible(article, { ...DEFAULTS, disabledSources: ['lobsters'] })).toBe(false);
    expect(isArticleVisible(article, { ...DEFAULTS, disabledLanguages: ['en'] })).toBe(false);
    expect(isArticleVisible(article, { ...DEFAULTS, disabledThemes: ['dev'] })).toBe(false);
  });

  it('hides an article whose title or excerpt contains an excluded keyword (PREF-05)', () => {
    expect(isArticleVisible(article, { ...DEFAULTS, excludedKeywords: ['java'] })).toBe(false);
    expect(isArticleVisible(article, { ...DEFAULTS, excludedKeywords: ['threads'] })).toBe(false);
    expect(isArticleVisible(article, { ...DEFAULTS, excludedKeywords: ['javascript'] })).toBe(true);
  });

  it('never shows an article of a source removed from the catalog (SRC-06)', () => {
    expect(isArticleVisible({ ...article, sourceId: 'removed-source' }, DEFAULTS)).toBe(false);
  });
});
