import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultPreferences, PREFERENCES_KEY, readPreferences } from '../../../app/storage/preferences';
import { browserLocalStorage } from '../../../app/validation/storage';

const DISABLED_KORBEN = { ...defaultPreferences(), disabledSources: ['korben'] };

// The composable keeps its state in the module: each test imports a fresh copy.
async function freshUsePreferences() {
  vi.resetModules();
  const module = await import('../../../app/composables/usePreferences');
  return module.usePreferences;
}

function testStorage(): Storage {
  const storage = browserLocalStorage();
  if (storage === null) {
    throw new Error('happy-dom provides localStorage');
  }
  return storage;
}

describe('usePreferences (PREF-01)', () => {
  beforeEach(() => {
    testStorage().clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shares one state between every caller and stores each change (PREF-01)', async () => {
    const usePreferences = await freshUsePreferences();
    const first = usePreferences();
    const second = usePreferences();
    expect(first.preferences.value).toEqual(defaultPreferences());

    first.setPreferences(DISABLED_KORBEN);

    expect(second.preferences.value).toEqual(DISABLED_KORBEN);
    expect(readPreferences(testStorage())).toEqual(DISABLED_KORBEN);
  });

  it('follows a change made in another tab (PREF-01)', async () => {
    const usePreferences = await freshUsePreferences();
    const { preferences } = usePreferences();
    const storage = testStorage();

    storage.setItem(PREFERENCES_KEY, JSON.stringify({ version: 1, ...DISABLED_KORBEN }));
    window.dispatchEvent(new StorageEvent('storage', { key: PREFERENCES_KEY }));
    expect(preferences.value).toEqual(DISABLED_KORBEN);

    storage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(preferences.value).toEqual(defaultPreferences());
  });

  it('keeps the preferences for the visit when the browser refuses localStorage (PREF-01)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });
    const usePreferences = await freshUsePreferences();
    const { preferences, setPreferences } = usePreferences();

    setPreferences(DISABLED_KORBEN);

    expect(preferences.value).toEqual(DISABLED_KORBEN);
    expect(warn).toHaveBeenCalledOnce();
  });
});
