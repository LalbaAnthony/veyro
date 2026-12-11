import type { NavDestination } from '../types/navigation';
import { MAIN_DESTINATIONS, MORE_DESTINATIONS } from './destinations';

// The name of the app, at the end of the title of every page.
export const APP_NAME = 'Veyro';

// The page shown at a path, or undefined outside the seven pages (NAV-01).
export function destinationAt(path: string): NavDestination | undefined {
  const withoutTrailingSlash = path.replace(/\/$/, '') || '/';
  return [...MAIN_DESTINATIONS, ...MORE_DESTINATIONS].find((destination) => destination.path === withoutTrailingSlash);
}

// The title of the document: the label of the page, as the navigation shows it, then the name of the
// app, so that every page has its own title in the browser tab and for screen readers (WCAG 2.4.2).
export function documentTitle(pageLabel: string | undefined): string {
  return pageLabel === undefined ? APP_NAME : `${pageLabel} – ${APP_NAME}`;
}
