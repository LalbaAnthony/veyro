import { describe, expect, it } from 'vitest';
import { buildMatchText, matchesAnyKeyword, matchesKeyword } from '../../../../shared/text/keywords';
import { normalizeText } from '../../../../shared/text/normalize';

function hides(keyword: string, title: string, excerpt: string | null = null): boolean {
  return matchesKeyword(buildMatchText(title, excerpt), keyword);
}

describe('normalizeText (PREF-05)', () => {
  it('lowercases, removes accents and collapses whitespace', () => {
    expect(normalizeText('  L’Électricité   à\tÇA\n Ère  ')).toBe('l’electricite a ca ere');
  });

  it('removes the accents of every Latin script, not only French', () => {
    expect(normalizeText('Ångström Øre Ñandú Şişli İstanbul')).toBe('angstrom øre nandu sisli istanbul');
  });
});

describe('excluded keywords (PREF-05)', () => {
  it('hides "Java 21" but not "JavaScript" with the keyword "Java"', () => {
    expect(hides('Java', 'Java 21 is out')).toBe(true);
    expect(hides('Java', 'Ten JavaScript tips')).toBe(false);
  });

  it('ignores case and accents on both sides', () => {
    expect(hides('ELECTRICITE', 'Le prix de l’électricité baisse')).toBe(true);
    expect(hides('électricité', 'PRIX DE L’ELECTRICITE')).toBe(true);
  });

  it('matches a whole word bounded by punctuation, the start or the end of the text', () => {
    expect(hides('rust', 'Rust, Go and Zig')).toBe(true);
    expect(hides('rust', 'Why (Rust) wins')).toBe(true);
    expect(hides('rust', 'We rewrote it in Rust')).toBe(true);
    expect(hides('rust', 'Trust and safety')).toBe(false);
    expect(hides('rust', 'A Rustacean’s guide')).toBe(false);
  });

  it('treats digits and letters of any script as part of a word', () => {
    expect(hides('go', 'Go 1.26 released')).toBe(true);
    expect(hides('go', 'go2 proposal')).toBe(false);
    expect(hides('ai', 'aiδ benchmark')).toBe(false);
    expect(hides('ia', 'L’IA générative')).toBe(true);
    expect(hides('x', 'x٣ release')).toBe(false);
    expect(hides('chapter', 'Chapterⅻ')).toBe(false);
  });

  it('does not treat superscripts, fractions and circled digits as part of a word, as PostgreSQL', () => {
    expect(hides('x', 'x² growth')).toBe(true);
    expect(hides('price', '½price')).toBe(true);
    expect(hides('step', 'step① done')).toBe(true);
  });

  it('matches a keyword that contains punctuation', () => {
    expect(hides('C++', 'Why C++ is back')).toBe(true);
    expect(hides('C++', 'C++26 is coming')).toBe(false);
  });

  it('matches a multi-word phrase whatever the spacing', () => {
    expect(hides('machine learning', 'Machine   Learning at scale')).toBe(true);
    expect(hides('machine  learning', 'Machine learning at scale')).toBe(true);
    expect(hides('machine learning', 'Learning machine code')).toBe(false);
  });

  it('looks in the excerpt as well as in the title', () => {
    expect(hides('crypto', 'Market news', 'Bitcoin and crypto fall')).toBe(true);
    expect(hides('crypto', 'Market news', null)).toBe(false);
  });

  it('never matches a phrase across the title and the excerpt', () => {
    expect(hides('open source', 'Why open', 'Source code is not enough')).toBe(false);
  });

  it('finds a valid occurrence after an invalid one', () => {
    expect(hides('java', 'JavaScript, then Java')).toBe(true);
  });

  it('never hides anything with a blank keyword', () => {
    expect(hides('   ', 'Any title')).toBe(false);
  });

  it('hides an article when any keyword matches', () => {
    const matchText = buildMatchText('Java 21 is out', null);
    expect(matchesAnyKeyword(matchText, ['python', 'java'])).toBe(true);
    expect(matchesAnyKeyword(matchText, ['python', 'kotlin'])).toBe(false);
    expect(matchesAnyKeyword(matchText, [])).toBe(false);
  });
});
