import { normalizeText } from './normalize';

// Letters, decimal digits of any script and letter numbers (Roman numerals): the `[[:alnum:]]` class
// of PostgreSQL, which the feed query uses. Superscripts, fractions and circled digits (other numbers)
// are not part of a word, in SQL as here.
const LETTER_OR_DIGIT = /^[\p{L}\p{Nd}\p{Nl}]$/u;

// The `match_text` of an article: title and excerpt normalized separately and joined by a line
// break, which no normalized keyword contains, so that a phrase never spans the title and the excerpt.
export function buildMatchText(title: string, excerpt: string | null): string {
  const normalizedTitle = normalizeText(title);
  return excerpt === null ? normalizedTitle : `${normalizedTitle}\n${normalizeText(excerpt)}`;
}

function isLetterOrDigit(character: string): boolean {
  return LETTER_OR_DIGIT.test(character);
}

// The code point that ends at `index`, or '' at the start of the text.
function characterBefore(text: string, index: number): string {
  return Array.from(text.slice(Math.max(0, index - 2), index)).at(-1) ?? '';
}

// The code point that starts at `index`, or '' at the end of the text.
function characterAfter(text: string, index: number): string {
  return Array.from(text.slice(index, index + 2)).at(0) ?? '';
}

// PREF-05: the keyword matches if it appears in the text bounded on each side by the start or the
// end of the text, or by a character that is neither a letter nor a digit. `matchText` must already
// be normalized (buildMatchText); the keyword is normalized here. The SQL implementation of the feed
// query must give the same results.
export function matchesKeyword(matchText: string, keyword: string): boolean {
  const needle = normalizeText(keyword);
  if (needle === '') {
    return false;
  }
  for (let index = matchText.indexOf(needle); index !== -1; index = matchText.indexOf(needle, index + 1)) {
    const before = characterBefore(matchText, index);
    const after = characterAfter(matchText, index + needle.length);
    if (!isLetterOrDigit(before) && !isLetterOrDigit(after)) {
      return true;
    }
  }
  return false;
}

export function matchesAnyKeyword(matchText: string, keywords: readonly string[]): boolean {
  return keywords.some((keyword) => matchesKeyword(matchText, keyword));
}
