import { encodeXML } from 'entities';
import { FOREM_MIN_REACTIONS, HN_MIN_POINTS, HN_WINDOW_MS } from '../sources/filters';
import type { FeedAdapter, FeedParser } from '../types/aggregator';
import { parseForemArticles, parseHnSearch, parseLobstersStories } from '../validation/apis';
import { parseAtomFeed, parseRssFeed } from '../validation/feeds';

// Adapters: from a response body to feed items (docs/architecture.md, "Collection registry").

const HN_ITEM_URL = 'https://news.ycombinator.com/item?id=';

// The normalization reads text as HTML: plain text from a JSON API is escaped, so that "<div>" in a
// title stays text.
function plainText(text: string): string {
  return encodeXML(text);
}

function nonEmpty(value: string | null | undefined): string | null {
  return value === undefined || value === null || value.trim() === '' ? null : value;
}

// SRC-02, also enforced by the query of the endpoint. The item links to the submitted article and to
// its discussion; an item without an external link, such as Ask HN, links to its discussion page
// only (SRC-05). Its points are its popularity (ART-09).
const hnAlgolia: FeedParser = (body, now) => {
  const { items, invalid } = parseHnSearch(body);
  const since = now.getTime() - HN_WINDOW_MS;
  return {
    items: items
      .filter((hit) => hit.points >= HN_MIN_POINTS && hit.created_at_i * 1000 > since)
      .map((hit) => {
        const page = `${HN_ITEM_URL}${encodeURIComponent(hit.objectID)}`;
        const external = nonEmpty(hit.url);
        return {
          link: external ?? page,
          title: plainText(hit.title),
          summaryHtml: nonEmpty(hit.story_text),
          contentHtml: null,
          published: hit.created_at,
          discussionLink: external === null ? null : page,
          popularity: hit.points,
        };
      }),
    invalid,
  };
};

// SRC-05: a text post, without an external link, links to its discussion page only. The score is
// the popularity (ART-09).
const lobsters: FeedParser = (body) => {
  const { items, invalid } = parseLobstersStories(body);
  return {
    items: items.map((story) => {
      const external = nonEmpty(story.url);
      return {
        link: external ?? story.comments_url,
        title: plainText(story.title),
        summaryHtml: nonEmpty(story.description),
        contentHtml: null,
        published: story.created_at,
        discussionLink: external === null ? null : story.comments_url,
        popularity: story.score ?? null,
      };
    }),
    invalid,
  };
};

// SRC-03: the reactions are filtered here, the 3 days by `top=3` in the endpoint. They are also the
// popularity (ART-09).
const forem: FeedParser = (body) => {
  const { items, invalid } = parseForemArticles(body);
  return {
    items: items
      .filter((article) => article.public_reactions_count >= FOREM_MIN_REACTIONS)
      .map((article) => {
        const description = nonEmpty(article.description);
        return {
          link: article.url,
          title: plainText(article.title),
          summaryHtml: description === null ? null : plainText(description),
          contentHtml: null,
          published: article.published_timestamp,
          discussionLink: null,
          popularity: article.public_reactions_count,
        };
      }),
    invalid,
  };
};

export const ADAPTERS = {
  rss: (body) => parseRssFeed(body),
  atom: (body) => parseAtomFeed(body),
  'hn-algolia': hnAlgolia,
  lobsters,
  forem,
} as const satisfies Record<FeedAdapter, FeedParser>;
