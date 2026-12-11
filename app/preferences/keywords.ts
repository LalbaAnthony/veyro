import { characterCount } from '../../shared/text/length';
import { normalizeText } from '../../shared/text/normalize';
import { MAX_EXCLUDED_KEYWORDS, MAX_KEYWORD_LENGTH } from '../../shared/validation/api';
import type { KeywordAddition } from '../types/preferences';

const WHITESPACE = /\s+/gu;

// PREF-05: 1 to 50 characters, 50 entries at most, duplicates ignored. The entry is kept as typed,
// spaces trimmed and collapsed; two entries are duplicates when they match the same texts, that is
// when they are equal ignoring case and accents (normalizeText).
export function addKeyword(keywords: readonly string[], input: string): KeywordAddition {
  const keyword = input.replace(WHITESPACE, ' ').trim();
  const normalized = normalizeText(keyword);
  if (normalized === '') {
    return { kind: 'empty' };
  }
  if (characterCount(keyword) > MAX_KEYWORD_LENGTH) {
    return { kind: 'too-long' };
  }
  const listed = keywords.find((entry) => normalizeText(entry) === normalized);
  if (listed !== undefined) {
    return { kind: 'duplicate', keyword: listed };
  }
  if (keywords.length >= MAX_EXCLUDED_KEYWORDS) {
    return { kind: 'full' };
  }
  return { kind: 'added', keywords: [...keywords, keyword] };
}

export function removeKeyword(keywords: readonly string[], keyword: string): string[] {
  return keywords.filter((entry) => entry !== keyword);
}
