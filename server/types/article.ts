// An item ready to be stored, as produced by the aggregator's normalization or by the seeder:
// plain text, publication date already clamped (ART-02).
export interface ArticleInput {
  readonly url: string;
  readonly discussionUrl: string | null;
  readonly title: string;
  readonly excerpt: string | null;
  readonly publishedAt: Date;
}

export interface InsertResult {
  readonly inserted: number;
  // Duplicates of a stored article (ART-03) and invalid items.
  readonly skipped: number;
}
