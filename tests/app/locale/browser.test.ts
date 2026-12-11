import { describe, expect, it } from 'vitest';
import { browserLocale } from '../../../app/locale/browser';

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
