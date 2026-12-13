import { decodeHTML } from 'entities';
import { characterCount } from '../../shared/text/length';
import { normalizeArticleUrl } from '../../shared/text/url';
import type { ArticleInput } from '../types/article';
import type { FeedItem } from '../types/feed';

// Item normalization (docs/architecture.md, "Collecting a source", step 6; ART-01, ART-02).

export const MAX_EXCERPT_LENGTH = 500;
const ELLIPSIS = '…';

const COMMENT = /<!--[\s\S]*?(?:-->|$)/g;
// Elements whose content is not text.
const NON_TEXT_ELEMENT = /<(script|style|template)\b[\s\S]*?(?:<\/\1\s*>|$)/gi;
// A tag, attribute values included, even when they contain ">".
const TAG = /<\/?[A-Za-z!?](?:[^>"']|"[^"]*"|'[^']*')*>/g;
const WHITESPACE = /\s+/gu;

// Plain text of an HTML fragment: comments, scripts and tags removed, HTML entities decoded,
// whitespace collapsed. Tags become spaces, so that two paragraphs do not merge two words.
export function htmlToText(html: string): string {
  const withoutMarkup = html.replace(COMMENT, ' ').replace(NON_TEXT_ELEMENT, ' ').replace(TAG, ' ');
  return decodeHTML(withoutMarkup).replace(WHITESPACE, ' ').trim();
}

// Cuts a text longer than `max` characters on the last whole word and appends "…", within `max`.
export function truncateOnWord(text: string, max: number = MAX_EXCERPT_LENGTH): string {
  if (characterCount(text) <= max) {
    return text;
  }
  const characters = Array.from(text);
  const kept = characters.slice(0, max - 1);
  // The character right after the kept part tells whether its last word is whole.
  const nextIsSpace = /\s/u.test(characters[max - 1] ?? '');
  const lastSpace = nextIsSpace ? kept.length : kept.findLastIndex((character) => /\s/u.test(character));
  const cut = lastSpace > 0 ? kept.slice(0, lastSpace) : kept;
  return `${cut.join('').trimEnd()}${ELLIPSIS}`;
}

function resolveLink(link: string | null, baseUrl: string): string | null {
  if (link === null) {
    return null;
  }
  try {
    return new URL(link, baseUrl).href;
  } catch {
    return null;
  }
}

function excerptOf(item: FeedItem): string | null {
  for (const html of [item.summaryHtml, item.contentHtml]) {
    const text = html === null ? '' : htmlToText(html);
    if (text !== '') {
      return truncateOnWord(text);
    }
  }
  return null;
}

// The publication date of the source; the collection date when it is missing, unreadable or in
// the future (ART-02).
export function clampPublicationDate(published: string | null, now: Date): Date {
  const time = published === null ? Number.NaN : Date.parse(published);
  return Number.isNaN(time) || time > now.getTime() ? now : new Date(time);
}

// An item ready to be stored, or null when it has no title or no http(s) link. Relative links are
// resolved against the URL of the feed.
export function normalizeFeedItem(item: FeedItem, context: { readonly baseUrl: string; readonly now: Date }): ArticleInput | null {
  const url = resolveLink(item.link, context.baseUrl);
  const title = item.title === null ? '' : htmlToText(item.title);
  if (url === null || normalizeArticleUrl(url) === null || title === '') {
    return null;
  }
  const discussionUrl = resolveLink(item.discussionLink, context.baseUrl);
  return {
    url,
    discussionUrl: discussionUrl !== null && normalizeArticleUrl(discussionUrl) !== null ? discussionUrl : null,
    title,
    excerpt: excerptOf(item),
    publishedAt: clampPublicationDate(item.published, context.now),
    popularity: item.popularity,
  };
}
