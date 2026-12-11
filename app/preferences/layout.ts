// Classes shared by the Sources and Preferences pages (DESIGN.md, "Layout"): their settings sit on
// the cover, under section headings on the near-black.

// A cover panel of rows separated by the rule of the list rows.
export const SETTINGS_PANEL_CLASS =
  'surface-cover divide-y divide-ink/14 bg-cover text-ink dark:divide-ink-dark/14 dark:bg-cover-dark dark:text-ink-dark';

// A row that toggles its switch: the whole row is its label.
export const SETTINGS_ROW_CLASS =
  'flex min-h-14 cursor-pointer items-center gap-3 py-3.5 pr-4 pl-4 transition-colors duration-150 ease-standard hover:bg-ink/6 dark:hover:bg-ink-dark/8';

// A section heading on the near-black; the sections are 24 px apart.
export const SETTINGS_HEADING_CLASS = 'px-3 pb-2 text-meta font-semibold text-shell-ink-muted';

// A message on the near-black, in the place of the help of Search; its color and the space below it
// depend on the page.
export const SETTINGS_MESSAGE_CLASS = 'max-w-[68ch] px-3 text-meta';
