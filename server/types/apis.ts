import type { z } from 'zod';
import type { foremArticleSchema, hnHitSchema, lobstersStorySchema } from '../validation/apis';

export type HnHit = z.infer<typeof hnHitSchema>;

export type LobstersStory = z.infer<typeof lobstersStorySchema>;

export type ForemArticle = z.infer<typeof foremArticleSchema>;

export interface ApiParseResult<T> {
  readonly items: readonly T[];
  // Items whose structure is invalid: skipped and counted.
  readonly invalid: number;
}
