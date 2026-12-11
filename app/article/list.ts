// The column of the list pages (DESIGN.md, "Layout"): 8 px from the screen edges below 600 px, 24 px
// from 600 px, centered and at most 720 px wide from 1024 px.
export const LIST_COLUMN_CLASS = 'mx-auto w-full px-2 medium:px-6 expanded:max-w-180 expanded:px-0';

// The height of a list page: the screen above the tab bar, the whole screen beside the sidebar.
export const LIST_PAGE_CLASS = 'flex h-[calc(100dvh_-_60px_-_env(safe-area-inset-bottom))] flex-col expanded:h-dvh';

// The notices of a list page, above the tab bar, as on the feed.
export const LIST_NOTICES_CLASS =
  'flex shrink-0 flex-col gap-2 px-2 pb-2 medium:px-6 expanded:mx-auto expanded:w-full expanded:max-w-xl expanded:px-0 expanded:pb-8';
