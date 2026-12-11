import type { InstallPromptEvent } from '../types/preferences';

// The `beforeinstallprompt` event of Chromium (PWA-04), which the DOM typings do not describe: it is
// recognized by the members the app uses.
export function isInstallPromptEvent(event: Event): event is InstallPromptEvent {
  return 'prompt' in event && typeof event.prompt === 'function' && 'userChoice' in event && event.userChoice instanceof Promise;
}
