import type { ArticleInput } from './article';

export interface SeedBatch {
  readonly sourceId: string;
  readonly items: readonly ArticleInput[];
}

export interface SeedResult {
  readonly deleted: number;
  readonly inserted: number;
}
