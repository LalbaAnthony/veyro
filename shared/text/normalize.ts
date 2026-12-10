const COMBINING_MARKS = /\p{M}/gu;
const WHITESPACE = /\s+/gu;

// Comparison form used for excluded keywords (PREF-05): lowercase, NFD decomposition with the
// combining marks (accents) removed, whitespace collapsed and trimmed. Computed on insert for
// `match_text`, on the server for the keywords of a feed request, and in the browser for the reserve.
export function normalizeText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(COMBINING_MARKS, '').replace(WHITESPACE, ' ').trim();
}
