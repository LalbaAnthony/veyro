import type { FilterPreferences } from '../../shared/types/api';
import type { LocaleChoice } from '../types/locale';
import type { StoredPreferences } from '../types/storage';
import { readStoredFlag, readStoredLocale, readStoredPreferences } from '../validation/storage';

// Preferences, the interface language and the iOS installation hint, in localStorage (PREF-01,
// docs/architecture.md, "Local storage"). The preferences list what is disabled: a source, language
// or theme added to the catalog is therefore active (PREF-02 to PREF-04).
export const PREFERENCES_KEY = 'veyro:preferences';
export const LOCALE_KEY = 'veyro:locale';
export const IOS_INSTALL_HINT_KEY = 'veyro:ios-install-hint-dismissed';

// Every source, language and theme active, no excluded keyword (PREF-02 to PREF-05).
export function defaultPreferences(): FilterPreferences {
  return { disabledSources: [], disabledLanguages: [], disabledThemes: [], excludedKeywords: [] };
}

// The defaults when nothing is stored or the stored value is invalid.
export function readPreferences(storage: Storage | null): FilterPreferences {
  const stored = storage === null ? null : readStoredPreferences(storage, PREFERENCES_KEY);
  if (stored === null) {
    return defaultPreferences();
  }
  return {
    disabledSources: stored.disabledSources,
    disabledLanguages: stored.disabledLanguages,
    disabledThemes: stored.disabledThemes,
    excludedKeywords: stored.excludedKeywords,
  };
}

// Throws when the browser refuses the write (quota).
export function writePreferences(storage: Storage, preferences: FilterPreferences): void {
  const stored: StoredPreferences = { version: 1, ...preferences };
  storage.setItem(PREFERENCES_KEY, JSON.stringify(stored));
}

// The interface language follows the browser until one is chosen (PREF-08).
export function readLocaleChoice(storage: Storage | null): LocaleChoice {
  return (storage === null ? null : readStoredLocale(storage, LOCALE_KEY)) ?? 'auto';
}

// Automatic removes the stored choice. Throws when the browser refuses the write (quota).
export function writeLocaleChoice(storage: Storage, choice: LocaleChoice): void {
  if (choice === 'auto') {
    storage.removeItem(LOCALE_KEY);
    return;
  }
  storage.setItem(LOCALE_KEY, JSON.stringify(choice));
}

export function readIosInstallHintDismissed(storage: Storage | null): boolean {
  return (storage === null ? null : readStoredFlag(storage, IOS_INSTALL_HINT_KEY)) ?? false;
}

// Throws when the browser refuses the write (quota).
export function dismissIosInstallHint(storage: Storage): void {
  storage.setItem(IOS_INSTALL_HINT_KEY, JSON.stringify(true));
}
