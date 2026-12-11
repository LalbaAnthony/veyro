import { defineNuxtPlugin } from '#imports';
import { listenForInstall } from '../composables/useInstall';

// Listens for the installation prompt of Chromium from the start: it fires once the page loads,
// before Preferences may be opened (PWA-04).
export default defineNuxtPlugin({
  name: 'veyro:install',
  setup() {
    listenForInstall();
  },
});
