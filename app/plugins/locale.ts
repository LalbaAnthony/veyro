import { defineNuxtPlugin } from '#imports';
import { browserLocale } from '../locale/browser';

// Interface language on launch (PREF-08), from the first language of the browser only. The browser
// detection of @nuxtjs/i18n is off: it ranks every entry of navigator.languages and picks French for
// a browser set to German then French.
export default defineNuxtPlugin({
  name: 'veyro:locale',
  dependsOn: ['i18n:plugin'],
  async setup(nuxtApp) {
    await nuxtApp.$i18n.setLocale(browserLocale(navigator.language));
  },
});
