import type { ThemeId } from '../../shared/types/catalog';

// The field of a theme, in the bands of the covers and the cartouches of the lists (Band-Only Rule of
// DESIGN.md): its color, with near-black text, white on AI violet (Ink-on-Band Rule).
export const THEME_FIELD_CLASS = {
  dev: 'bg-theme-dev text-ink',
  security: 'bg-theme-security text-ink',
  ai: 'bg-theme-ai text-on-theme-ai',
  oss: 'bg-theme-oss text-ink',
  infra: 'bg-theme-infra text-ink',
  news: 'bg-theme-news text-ink',
} as const satisfies Record<ThemeId, string>;
