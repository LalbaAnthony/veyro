export interface NormalizedArticleUrl {
  // URL of the original, tracking parameters and fragment removed, parameters sorted: the `url` column.
  readonly url: string;
  // Deduplication key: no scheme, no `www.`, no default port, no trailing slash (ART-03).
  readonly dedupKey: string;
}

export interface ArticleIdentity {
  // Stable identifier derived from the deduplication key (ART-04).
  readonly id: string;
  readonly url: string;
}
