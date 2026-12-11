import { computed, shallowRef } from 'vue';
import type { ShallowRef } from 'vue';
import type { FilterPreferences } from '../../shared/types/api';
import { PREFERENCES_KEY, readPreferences, writePreferences } from '../storage/preferences';
import type { PreferencesHandle } from '../types/storage';
import { browserLocalStorage } from '../validation/storage';

// The preferences shared by every component (PREF-01): read from localStorage on first use, and kept
// in step with the other tabs of the app through the `storage` event. When the browser refuses
// localStorage, they last for the visit only.
let storage: Storage | null = null;
let current: ShallowRef<FilterPreferences> | null = null;

function onStorage(event: StorageEvent): void {
  // A null key means that another tab cleared the whole storage.
  if (current !== null && (event.key === PREFERENCES_KEY || event.key === null)) {
    current.value = readPreferences(storage);
  }
}

function load(): ShallowRef<FilterPreferences> {
  storage = browserLocalStorage();
  const loaded = shallowRef(readPreferences(storage));
  window.addEventListener('storage', onStorage);
  return loaded;
}

function setPreferences(next: FilterPreferences): void {
  if (storage !== null) {
    writePreferences(storage, next);
  }
  if (current !== null) {
    current.value = next;
  }
}

export function usePreferences(): PreferencesHandle {
  current ??= load();
  const state = current;
  return { preferences: computed(() => state.value), setPreferences, persistent: storage !== null };
}
