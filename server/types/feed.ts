// An item as read from a source, before normalization: HTML text, raw link and date.
export interface FeedItem {
  readonly link: string | null;
  readonly title: string | null;
  // Summary of the item (RSS description, Atom summary).
  readonly summaryHtml: string | null;
  // Full content, only used to produce an excerpt when there is no summary.
  readonly contentHtml: string | null;
  readonly published: string | null;
  readonly discussionLink: string | null;
  // Count of votes, or of comments when the source has no votes (ART-09); null when it exposes none.
  readonly popularity: number | null;
}

export interface FeedParseResult {
  readonly items: readonly FeedItem[];
  // Items whose structure is invalid: skipped and counted.
  readonly invalid: number;
}
