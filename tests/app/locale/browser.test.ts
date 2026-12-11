import { describe, expect, it } from 'vitest';
import { browserLocale, interfaceLocale } from '../../../app/locale/browser';

describe('browserLocale (PREF-08)', () => {
  it('chooses French when the language of the browser is French, whatever its region (PREF-08)', () => {
    expect(browserLocale('fr')).toBe('fr');
    expect(browserLocale('fr-FR')).toBe('fr');
    expect(browserLocale('fr-CA')).toBe('fr');
    expect(browserLocale('FR-be')).toBe('fr');
  });

  it('chooses English for any other language (PREF-08)', () => {
    expect(browserLocale('en-US')).toBe('en');
    expect(browserLocale('de-DE')).toBe('en');
    expect(browserLocale('')).toBe('en');
  });

  it('does not take a language whose code only starts with the letters fr for French (PREF-08)', () => {
    // North Frisian.
    expect(browserLocale('frr')).toBe('en');
  });
});

describe('interfaceLocale (PREF-08)', () => {
  it('takes the language chosen in Preferences over the one of the browser (PREF-08)', () => {
    expect(interfaceLocale('en', 'fr-FR')).toBe('en');
    expect(interfaceLocale('fr', 'en-US')).toBe('fr');
  });

  it('follows the browser when the choice is automatic (PREF-08)', () => {
    expect(interfaceLocale('auto', 'fr-FR')).toBe('fr');
    expect(interfaceLocale('auto', 'de-DE')).toBe('en');
  });
});
