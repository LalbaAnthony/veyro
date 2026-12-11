import type { ComputedRef } from 'vue';

// Interface languages (I18N-01, PREF-08).
export type AppLocale = 'fr' | 'en';

// The interface language chosen in Preferences: `auto` follows the language of the browser.
export type LocaleChoice = AppLocale | 'auto';

export interface LocaleChoiceHandle {
  readonly choice: ComputedRef<LocaleChoice>;
  // Applies the language at once and stores the choice; for the visit only when the browser refuses
  // the write.
  readonly choose: (next: LocaleChoice) => Promise<void>;
}
