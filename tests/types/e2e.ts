// Interface languages, as the end-to-end tests set them through the browser locale.
export type E2eLanguage = 'fr' | 'en';

// A text of the interface in both languages.
export type E2eText = Readonly<Record<E2eLanguage, string>>;

// A page of the app (docs/specifications.md, section 6).
export interface E2ePage {
  readonly path: string;
  // Its title, and the label of its link in the navigation.
  readonly label: E2eText;
  // Reached through the More sheet below 1024 px.
  readonly inMoreSheet: boolean;
}

// An article as POST /api/feed returns it (FeedArticleDto): the end-to-end tests cannot import the
// shared types, whose relative imports carry no extension.
export interface E2eArticle {
  readonly id: string;
  readonly url: string;
  readonly discussionUrl: string | null;
  readonly sourceId: string;
  readonly title: string;
  readonly excerpt: string | null;
  readonly publishedAt: string;
  readonly popularity: 1 | 2 | 3 | null;
}

// The parts of a feed request the tests check.
export interface E2eFeedRequest {
  readonly session: { readonly seed: string; readonly asOf: string | null };
  readonly cursor: string | null;
  readonly exclude: readonly string[];
}

// A response of the mocked POST /api/feed.
export interface E2eFeedReply {
  readonly status: number;
  readonly body: object;
  readonly headers?: Readonly<Record<string, string>>;
}

// A layout breakpoint of DESIGN.md.
export interface E2eBreakpoint {
  readonly name: string;
  readonly viewport: { readonly width: number; readonly height: number };
  // The sidebar replaces the tab bar.
  readonly sidebar: boolean;
}
