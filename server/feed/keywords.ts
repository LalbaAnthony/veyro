import { normalizeText } from '../../shared/text/normalize';

// Every character other than a letter, a digit or a space. In a PostgreSQL advanced regular
// expression, a backslash followed by such a character is that character, literally.
const NOT_LETTER_DIGIT_OR_SPACE = /[^\p{L}\p{N} ]/gu;

// PostgreSQL regular expression of a normalized keyword (docs/architecture.md, "Excluded keywords"):
// the keyword bounded on each side by the start or the end of the text, or by a character that is
// neither a letter nor a digit. Same results as matchesKeyword (shared/text/keywords.ts).
export function keywordPattern(normalizedKeyword: string): string {
  const literal = normalizedKeyword.replace(NOT_LETTER_DIGIT_OR_SPACE, (character) => `\\${character}`);
  return `(^|[^[:alnum:]])${literal}($|[^[:alnum:]])`;
}

// Patterns of the excluded keywords of a request (PREF-05): normalized, without duplicates, and
// without the keywords that normalize to nothing, which match no text.
export function keywordPatterns(keywords: readonly string[]): string[] {
  const normalized = new Set(keywords.map(normalizeText).filter((keyword) => keyword !== ''));
  return [...normalized].map(keywordPattern);
}
