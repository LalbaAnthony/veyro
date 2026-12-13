import type { SourceId } from '../../shared/types/catalog';

// An article inserted by an integration test (tests/integration/support/articles.ts).
export interface TestArticle {
  readonly sourceId: SourceId;
  readonly publishedAt: Date;
  // The publication date when absent.
  readonly collectedAt?: Date;
  readonly title?: string;
  readonly excerpt?: string | null;
  // None when absent (ART-09).
  readonly popularity?: number | null;
}
