export type Language = 'fr' | 'en';

export type ThemeId = 'dev' | 'security' | 'ai' | 'oss' | 'infra' | 'news';

export type AccessType = 'rss' | 'atom' | 'api';

export type SourceId =
  | 'hacker-news'
  | 'lobsters'
  | 'dev-community'
  | 'journal-du-hacker'
  | 'ars-technica'
  | 'the-register'
  | 'techcrunch'
  | 'the-verge'
  | 'le-monde-informatique'
  | 'zdnet-fr'
  | 'linuxfr'
  | 'cert-fr'
  | 'krebs-on-security'
  | 'simon-willison'
  | 'github-blog'
  | 'infoq'
  | 'korben'
  | 'developpez'
  | 'wordpress-news';

// SRC-01: exactly one language and one or more themes.
export interface Source {
  readonly id: SourceId;
  readonly name: string;
  readonly url: string;
  readonly access: AccessType;
  readonly language: Language;
  readonly themes: readonly [ThemeId, ...ThemeId[]];
}
