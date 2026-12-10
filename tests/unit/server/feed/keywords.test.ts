import { describe, expect, it } from 'vitest';
import { keywordPattern, keywordPatterns } from '../../../../server/feed/keywords';

describe('keywordPattern', () => {
  it('bounds the keyword by the start, the end or a character that is neither a letter nor a digit (PREF-05)', () => {
    expect(keywordPattern('java')).toBe('(^|[^[:alnum:]])java($|[^[:alnum:]])');
  });

  it('escapes every character other than a letter, a digit or a space', () => {
    expect(keywordPattern('c++')).toBe('(^|[^[:alnum:]])c\\+\\+($|[^[:alnum:]])');
    expect(keywordPattern('.net core')).toBe('(^|[^[:alnum:]])\\.net core($|[^[:alnum:]])');
    for (const special of ['.', '^', '$', '|', '?', '*', '+', '(', ')', '[', ']', '{', '}', '\\', '-', '’', '😀']) {
      expect(keywordPattern(`a${special}b`)).toContain(`a\\${special}b`);
    }
  });

  it('keeps letters and digits of any script as they are', () => {
    expect(keywordPattern('日本 ٣ ⅻ x²')).toBe('(^|[^[:alnum:]])日本 ٣ ⅻ x²($|[^[:alnum:]])');
  });
});

describe('keywordPatterns', () => {
  it('normalizes the keywords and ignores duplicates (PREF-05)', () => {
    expect(keywordPatterns(['Élection', 'election', 'Open   Source'])).toEqual([keywordPattern('election'), keywordPattern('open source')]);
  });

  it('drops a keyword that normalizes to nothing', () => {
    expect(keywordPatterns(['   ', '́'])).toEqual([]);
  });
});
