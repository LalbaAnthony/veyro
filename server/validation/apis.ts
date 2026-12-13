import { z } from 'zod';
import type { ApiParseResult, ForemArticle, HnHit, LobstersStory } from '../types/apis';

// JSON responses of the API sources (docs/architecture.md, "Collection registry"). Each item is
// read on its own: an invalid item is skipped and counted, it does not fail the source.

// Hacker News through Algolia: https://hn.algolia.com/api
export const hnHitSchema = z.looseObject({
  objectID: z.string().min(1),
  title: z.string(),
  url: z.string().nullish(),
  story_text: z.string().nullish(),
  points: z.number(),
  created_at: z.string(),
  created_at_i: z.number(),
});

// Lobsters: https://lobste.rs/hottest.json. `url` is empty for a text post. A story without a
// readable `score` is kept, without popularity (ART-09).
export const lobstersStorySchema = z.looseObject({
  title: z.string(),
  score: z.number().nullish().catch(null),
  url: z.string(),
  comments_url: z.string(),
  description: z.string(),
  created_at: z.string(),
});

// DEV Community, a Forem instance: https://developers.forem.com/api/v1
export const foremArticleSchema = z.looseObject({
  title: z.string(),
  url: z.string(),
  description: z.string().nullish(),
  published_timestamp: z.string(),
  public_reactions_count: z.number(),
});

const hnResponseSchema = z.looseObject({ hits: z.array(z.unknown()) });
const listSchema = z.array(z.unknown());

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body) as unknown;
  } catch (error) {
    throw new Error(`Invalid JSON: ${error instanceof Error ? error.message : 'unreadable body'}`, { cause: error });
  }
}

function parseItems<T>(rawItems: readonly unknown[], schema: z.ZodType<T>): ApiParseResult<T> {
  const items: T[] = [];
  let invalid = 0;
  for (const raw of rawItems) {
    const result = schema.safeParse(raw);
    if (result.success) {
      items.push(result.data);
    } else {
      invalid += 1;
    }
  }
  return { items, invalid };
}

function parseList(body: string, description: string): unknown[] {
  const list = listSchema.safeParse(parseJson(body));
  if (!list.success) {
    throw new Error(`Not ${description}: the response is not a JSON array.`);
  }
  return list.data;
}

export function parseHnSearch(body: string): ApiParseResult<HnHit> {
  const response = hnResponseSchema.safeParse(parseJson(body));
  if (!response.success) {
    throw new Error('Not an Algolia search response: `hits` is missing.');
  }
  return parseItems(response.data.hits, hnHitSchema);
}

export function parseLobstersStories(body: string): ApiParseResult<LobstersStory> {
  return parseItems(parseList(body, 'a Lobsters story list'), lobstersStorySchema);
}

export function parseForemArticles(body: string): ApiParseResult<ForemArticle> {
  return parseItems(parseList(body, 'a Forem article list'), foremArticleSchema);
}
