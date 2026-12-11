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

// A layout breakpoint of DESIGN.md.
export interface E2eBreakpoint {
  readonly name: string;
  readonly viewport: { readonly width: number; readonly height: number };
  // The sidebar replaces the tab bar.
  readonly sidebar: boolean;
}
