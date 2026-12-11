import { defineI18nConfig } from '#imports';
import en from './locales/en.json';
import fr from './locales/fr.json';

// The messages are small: bundled with the app rather than loaded per locale (docs/architecture.md, "i18n").
export default defineI18nConfig(() => ({
  fallbackLocale: 'en',
  messages: { en, fr },
}));
