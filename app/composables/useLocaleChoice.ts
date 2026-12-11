import { computed, shallowRef } from 'vue';
import type { ShallowRef } from 'vue';
import { useI18n } from '#imports';
import { interfaceLocale } from '../locale/browser';
import { readLocaleChoice, writeLocaleChoice } from '../storage/preferences';
import type { LocaleChoice, LocaleChoiceHandle } from '../types/locale';
import { browserLocalStorage } from '../validation/storage';

// The interface language chosen in Preferences (PREF-08), shared by every component. Read once from
// localStorage; app/plugins/locale.ts applies it on launch.
let current: ShallowRef<LocaleChoice> | null = null;

export function useLocaleChoice(): LocaleChoiceHandle {
  const { setLocale } = useI18n();
  current ??= shallowRef(readLocaleChoice(browserLocalStorage()));
  const state = current;

  async function choose(next: LocaleChoice): Promise<void> {
    const storage = browserLocalStorage();
    if (storage !== null) {
      try {
        writeLocaleChoice(storage, next);
      } catch (error) {
        console.error('The interface language could not be stored: it lasts for this visit.', error);
      }
    }
    state.value = next;
    await setLocale(interfaceLocale(next, navigator.language));
  }

  return { choice: computed(() => state.value), choose };
}
