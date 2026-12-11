import type { FilterPreferences } from '../../shared/types/api';
import type { PreferencesHandle } from '../types/storage';

// The list of disabled entries once `id` is switched on or off (PREF-02 to PREF-04): the preferences
// store what is disabled, so that an entry added to the catalog is active.
export function withEnabled(disabled: readonly string[], id: string, enabled: boolean): string[] {
  if (enabled) {
    return disabled.filter((entry) => entry !== id);
  }
  return disabled.includes(id) ? [...disabled] : [...disabled, id];
}

// Applies a change from the Sources or Preferences page. A write the browser refuses (quota) leaves
// the preferences as they were: the control goes back to its state.
export function applyPreferences(handle: PreferencesHandle, next: FilterPreferences): void {
  try {
    handle.setPreferences(next);
  } catch (error) {
    console.error('The preferences could not be stored.', error);
  }
}
