import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSourceVisible } from '../../../shared/catalog/visibility';
import { SOURCES } from '../../../shared/catalog/sources';
import {
  defaultPreferences,
  dismissIosInstallHint,
  IOS_INSTALL_HINT_KEY,
  LOCALE_KEY,
  PREFERENCES_KEY,
  readIosInstallHintDismissed,
  readLocaleChoice,
  readPreferences,
  writeLocaleChoice,
  writePreferences,
} from '../../../app/storage/preferences';
import { browserLocalStorage } from '../../../app/validation/storage';

function testStorage(): Storage {
  const storage = browserLocalStorage();
  if (storage === null) {
    throw new Error('happy-dom provides localStorage');
  }
  return storage;
}

describe('preferences (PREF-01 to PREF-05)', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = testStorage();
    storage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('activates every source, language and theme, with no excluded keyword, by default (PREF-02 to PREF-05)', () => {
    expect(readPreferences(storage)).toEqual({
      disabledSources: [],
      disabledLanguages: [],
      disabledThemes: [],
      excludedKeywords: [],
    });
    expect(readPreferences(null)).toEqual(defaultPreferences());
  });

  it('reads back the preferences it wrote (PREF-01)', () => {
    const preferences = {
      disabledSources: ['korben'],
      disabledLanguages: ['fr'],
      disabledThemes: ['security'],
      excludedKeywords: ['Java'],
    };
    writePreferences(storage, preferences);

    expect(readPreferences(storage)).toEqual(preferences);
    expect(storage.getItem(PREFERENCES_KEY)).toContain('"version":1');
  });

  it('keeps active a source or a theme that the stored preferences do not mention (PREF-02, PREF-04)', () => {
    // Stored before the catalog gained the sources and themes absent from these lists.
    writePreferences(storage, { ...defaultPreferences(), disabledSources: ['korben'], disabledThemes: ['news'] });
    const preferences = readPreferences(storage);

    const added = SOURCES.filter((source) => source.id !== 'korben' && source.themes.some((theme) => theme !== 'news'));
    expect(added.length).toBeGreaterThan(0);
    for (const source of added) {
      expect(isSourceVisible(source, preferences)).toBe(true);
    }
  });

  it.each([
    ['not JSON', '{version: 1'],
    ['of an unknown version', JSON.stringify({ ...defaultPreferences(), version: 2 })],
    ['with more than 50 excluded keywords', JSON.stringify({ ...defaultPreferences(), version: 1, excludedKeywords: Array.from({ length: 51 }, (_, index) => `word${index}`) })],
    ['with a keyword over 50 characters', JSON.stringify({ ...defaultPreferences(), version: 1, excludedKeywords: ['x'.repeat(51)] })],
  ])('replaces preferences %s by the defaults, with a warning (PREF-05)', (_case, raw) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(PREFERENCES_KEY, raw);

    expect(readPreferences(storage)).toEqual(defaultPreferences());
    expect(warn).toHaveBeenCalledOnce();
  });

  it('remembers that the iOS installation hint was dismissed (PWA-04)', () => {
    expect(readIosInstallHintDismissed(storage)).toBe(false);

    dismissIosInstallHint(storage);

    expect(readIosInstallHintDismissed(storage)).toBe(true);
    expect(readIosInstallHintDismissed(null)).toBe(false);
  });

  it('shows the iOS installation hint again when its flag is invalid, with a warning (PWA-04)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(IOS_INSTALL_HINT_KEY, '"yes"');

    expect(readIosInstallHintDismissed(storage)).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('follows the browser language until an interface language is chosen, and again once Automatic is (PREF-08)', () => {
    expect(readLocaleChoice(storage)).toBe('auto');
    expect(readLocaleChoice(null)).toBe('auto');

    writeLocaleChoice(storage, 'fr');
    expect(readLocaleChoice(storage)).toBe('fr');

    writeLocaleChoice(storage, 'auto');
    expect(readLocaleChoice(storage)).toBe('auto');
    expect(storage.getItem(LOCALE_KEY)).toBeNull();
  });

  it('follows the browser language when the stored interface language is invalid, with a warning (PREF-08)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(LOCALE_KEY, '"de"');

    expect(readLocaleChoice(storage)).toBe('auto');
    expect(warn).toHaveBeenCalledOnce();
  });
});
