import type { Component } from 'vue';

// A page of the app as the navigation shows it (NAV-01).
export interface NavDestination {
  // Route of the page (docs/specifications.md, section 6).
  readonly path: string;
  // Key of its label in i18n/locales/.
  readonly labelKey: string;
  readonly icon: Component;
}

export interface NavLinkProps {
  readonly destination: NavDestination;
}

export interface MoreSheetProps {
  readonly open: boolean;
}

export interface PagePlaceholderProps {
  // Key of the page title in i18n/locales/.
  readonly titleKey: string;
}

export interface TabBarProps {
  // The More sheet is open.
  readonly moreOpen: boolean;
}
