// "Characters" are code points, as PostgreSQL's char_length counts them; String#length counts
// UTF-16 code units, two for an emoji.
export function characterCount(text: string): number {
  return Array.from(text).length;
}
