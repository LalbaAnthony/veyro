// A locale file of i18n/locales/: messages, grouped by key.
export interface MessageTree {
  readonly [key: string]: string | MessageTree;
}
