import type { AppLocale, LocaleChoice } from '../types/locale';

// Default interface language (PREF-08): French when the language of the browser is French, whatever
// its region (`fr`, `fr-FR`, `fr-CA`), English otherwise.
export function browserLocale(language: string): AppLocale {
  return /^fr(?:-|$)/i.test(language) ? 'fr' : 'en';
}

// The language chosen in Preferences, or the one of the browser when the choice is automatic.
export function interfaceLocale(choice: LocaleChoice, browserLanguage: string): AppLocale {
  return choice === 'auto' ? browserLocale(browserLanguage) : choice;
}
