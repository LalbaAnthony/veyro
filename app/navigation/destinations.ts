import { Bookmark, Clock, Info, Rss, Search, Settings } from '@lucide/vue';
import type { NavDestination } from '../types/navigation';
import { designIcon, FeedIcon } from './icons';
import { ROUTES } from './routes';

// The seven pages as the navigation shows them (NAV-01).

// In the tab bar and at the top of the sidebar.
export const MAIN_DESTINATIONS: readonly NavDestination[] = [
  { path: ROUTES.feed, labelKey: 'nav.feed', icon: FeedIcon },
  { path: ROUTES.search, labelKey: 'nav.search', icon: designIcon(Search) },
  { path: ROUTES.favorites, labelKey: 'nav.favorites', icon: designIcon(Bookmark) },
  { path: ROUTES.history, labelKey: 'nav.history', icon: designIcon(Clock) },
];

// In the More sheet on mobile, below the separator of the sidebar on desktop.
export const MORE_DESTINATIONS: readonly NavDestination[] = [
  { path: ROUTES.sources, labelKey: 'nav.sources', icon: designIcon(Rss) },
  { path: ROUTES.settings, labelKey: 'nav.settings', icon: designIcon(Settings) },
  { path: ROUTES.about, labelKey: 'nav.about', icon: designIcon(Info) },
];
