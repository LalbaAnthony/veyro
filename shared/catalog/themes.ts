import type { ThemeId } from '../types/catalog';

// Themes in display order (PREF-04). Their names are translated by the interface (I18N-02).
export const THEMES = ['dev', 'security', 'ai', 'oss', 'infra', 'news'] as const satisfies readonly ThemeId[];
