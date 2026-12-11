// Routes of the seven pages (docs/specifications.md, section 6).
export const ROUTES = {
  feed: '/',
  search: '/search',
  favorites: '/favorites',
  history: '/history',
  sources: '/sources',
  settings: '/settings',
  about: '/about',
} as const;

// The pages of the More sheet on mobile, below the separator of the sidebar on desktop.
const MORE_PATHS: readonly string[] = [ROUTES.sources, ROUTES.settings, ROUTES.about];

// Whether a path is one of the pages of the More sheet: the More tab is then current.
export function isMorePath(path: string): boolean {
  const withoutTrailingSlash = path.replace(/\/$/, '') || '/';
  return MORE_PATHS.includes(withoutTrailingSlash);
}
