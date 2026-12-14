import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../../../../shared/catalog/languages';
import { findSource, SOURCES } from '../../../../shared/catalog/sources';
import { THEMES } from '../../../../shared/catalog/themes';

describe('source catalog (section 4)', () => {
  it('lists the 19 sources of the specifications, in their order', () => {
    expect(SOURCES.map((source) => source.id)).toEqual([
      'hacker-news',
      'lobsters',
      'dev-community',
      'journal-du-hacker',
      'ars-technica',
      'the-register',
      'techcrunch',
      'the-verge',
      'le-monde-informatique',
      'zdnet-fr',
      'linuxfr',
      'cert-fr',
      'krebs-on-security',
      'simon-willison',
      'github-blog',
      'infoq',
      'korben',
      'developpez',
      'wordpress-news',
    ]);
  });

  it('gives every source exactly one known language and one or more distinct known themes (SRC-01)', () => {
    for (const source of SOURCES) {
      expect(LANGUAGES).toContain(source.language);
      expect(source.themes.length).toBeGreaterThan(0);
      expect(new Set(source.themes).size).toBe(source.themes.length);
      for (const theme of source.themes) {
        expect(THEMES).toContain(theme);
      }
    }
  });

  it('gives every source an HTTPS root URL without a trailing slash', () => {
    for (const source of SOURCES) {
      expect(source.url).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    }
  });

  it('has the six themes, with the identifiers of the API contract', () => {
    expect(THEMES).toEqual(['dev', 'security', 'ai', 'oss', 'infra', 'news']);
  });

  it('finds a source by identifier and returns nothing for an unknown one (SRC-06)', () => {
    expect(findSource('linuxfr')?.name).toBe('LinuxFr.org');
    expect(findSource('removed-source')).toBeUndefined();
  });
});
