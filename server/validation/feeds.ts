import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { z } from 'zod';
import type { FeedItem, FeedParseResult } from '../types/feed';

// RSS 2.0 and Atom 1.0 documents read by fast-xml-parser, then by Zod schemas
// (docs/architecture.md, "Collecting a source"). Text keeps its HTML: XML entities are decoded here,
// tags and HTML entities by the normalization of the aggregator.

// Elements that may repeat, always read as arrays.
const ARRAY_TAGS: ReadonlySet<string> = new Set(['item', 'entry', 'link']);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  // Default and DOCTYPE entities, with the expansion limits of fast-xml-parser. htmlEntities also
  // decodes numeric character references (`&#60;p&#62;` in Journal du Hacker), which are XML.
  // `&amp;` is decoded last, so `&amp;lt;` stays the HTML entity `&lt;` until the normalization
  // decodes it, after the tags are stripped.
  processEntities: true,
  htmlEntities: true,
  isArray: (tagName) => ARRAY_TAGS.has(tagName),
});

// An element read as text: a string, or an object when it carries attributes. An element without
// text of its own, such as XHTML content, reads as null.
const textSchema = z
  .union([z.string(), z.looseObject({ '#text': z.string().optional() })])
  .transform((value) => (typeof value === 'string' ? value : (value['#text'] ?? null)));

const rssItemSchema = z.looseObject({
  title: textSchema.optional(),
  link: z.array(textSchema).optional(),
  description: textSchema.optional(),
  'content:encoded': textSchema.optional(),
  pubDate: textSchema.optional(),
  'dc:date': textSchema.optional(),
  comments: textSchema.optional(),
  // RSS Slash module: the number of comments (ART-09). Unreadable, it leaves the item without
  // popularity rather than invalid.
  'slash:comments': textSchema.optional().catch(undefined),
});

const rssDocumentSchema = z.looseObject({
  rss: z.looseObject({
    channel: z.looseObject({ item: z.array(z.unknown()).optional() }),
  }),
});

const atomLinkSchema = z.union([
  z.string(),
  z.looseObject({ '@_href': z.string().optional(), '@_rel': z.string().optional() }),
]);

const atomEntrySchema = z.looseObject({
  title: textSchema.optional(),
  link: z.array(atomLinkSchema).optional(),
  summary: textSchema.optional(),
  content: textSchema.optional(),
  published: textSchema.optional(),
  updated: textSchema.optional(),
});

const atomDocumentSchema = z.looseObject({
  feed: z.looseObject({ entry: z.array(z.unknown()).optional() }),
});

function nonEmpty(value: string | null | undefined): string | null {
  return value === undefined || value === null || value === '' ? null : value;
}

// A count written in decimal digits, such as the Slash module's; null otherwise. Nine digits at most
// keep it within the integer column that stores it.
const COUNT = /^\d{1,9}$/;

function count(value: string | null | undefined): number | null {
  return value !== undefined && value !== null && COUNT.test(value) ? Number(value) : null;
}

function parseXml(body: string): unknown {
  const validation = XMLValidator.validate(body);
  if (validation !== true) {
    throw new Error(`Invalid XML: ${validation.err.msg} (line ${validation.err.line})`);
  }
  return parser.parse(body) as unknown;
}

function parseItems<T>(
  rawItems: readonly unknown[],
  schema: z.ZodType<T>,
  toFeedItem: (item: T) => FeedItem,
): FeedParseResult {
  const items: FeedItem[] = [];
  let invalid = 0;
  for (const raw of rawItems) {
    const result = schema.safeParse(raw);
    if (result.success) {
      items.push(toFeedItem(result.data));
    } else {
      invalid += 1;
    }
  }
  return { items, invalid };
}

// RSS 2.0: link, title, description falling back to content:encoded, pubDate falling back to
// dc:date, comments as the discussion link, slash:comments as the popularity.
export function parseRssFeed(body: string): FeedParseResult {
  const document = rssDocumentSchema.safeParse(parseXml(body));
  if (!document.success) {
    throw new Error('Not an RSS 2.0 document: <rss><channel> is missing.');
  }
  return parseItems(document.data.rss.channel.item ?? [], rssItemSchema, (item) => ({
    link: item.link?.map(nonEmpty).find((link) => link !== null) ?? null,
    title: nonEmpty(item.title),
    summaryHtml: nonEmpty(item.description),
    contentHtml: nonEmpty(item['content:encoded']),
    published: nonEmpty(item.pubDate) ?? nonEmpty(item['dc:date']),
    discussionLink: nonEmpty(item.comments),
    popularity: count(item['slash:comments']),
  }));
}

function atomLink(links: z.infer<typeof atomLinkSchema>[] | undefined): string | null {
  const candidates = (links ?? []).flatMap((link) =>
    typeof link === 'string' ? [] : [{ href: nonEmpty(link['@_href']), rel: link['@_rel'] ?? 'alternate' }],
  );
  const alternate = candidates.find((link) => link.rel === 'alternate' && link.href !== null);
  return alternate?.href ?? candidates.find((link) => link.href !== null)?.href ?? null;
}

// Atom 1.0: link[rel=alternate] falling back to the first link, title, summary falling back to
// content, published falling back to updated. Atom has no discussion link, and no popularity in the
// feeds of the catalog.
export function parseAtomFeed(body: string): FeedParseResult {
  const document = atomDocumentSchema.safeParse(parseXml(body));
  if (!document.success) {
    throw new Error('Not an Atom 1.0 document: <feed> is missing.');
  }
  return parseItems(document.data.feed.entry ?? [], atomEntrySchema, (entry) => ({
    link: atomLink(entry.link),
    title: nonEmpty(entry.title),
    summaryHtml: nonEmpty(entry.summary),
    contentHtml: nonEmpty(entry.content),
    published: nonEmpty(entry.published) ?? nonEmpty(entry.updated),
    discussionLink: null,
    popularity: null,
  }));
}
