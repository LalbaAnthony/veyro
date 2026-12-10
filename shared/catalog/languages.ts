import type { Language } from '../types/catalog';

// Article languages (PREF-03).
export const LANGUAGES = ['fr', 'en'] as const satisfies readonly Language[];
