import { computed, shallowRef } from 'vue';
import { installOffer, isIosSafari } from '../preferences/install';
import { dismissIosInstallHint, readIosInstallHintDismissed } from '../storage/preferences';
import type { InstallHandle, InstallPromptEvent, IosInstallHintHandle } from '../types/preferences';
import { isInstallPromptEvent } from '../validation/install';
import { browserLocalStorage } from '../validation/storage';

// Installation of the app (PWA-04). Chromium fires `beforeinstallprompt` once the page loads: the
// plugin app/plugins/install.ts listens from the start, keeps the event, and stops the browser from
// showing its own prompt, so that installation is only offered in Preferences.
const promptEvent = shallowRef<InstallPromptEvent | null>(null);
const installed = shallowRef(false);
const hintDismissed = shallowRef<boolean | null>(null);

export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    if (!isInstallPromptEvent(event)) {
      return;
    }
    event.preventDefault();
    promptEvent.value = event;
  });
  window.addEventListener('appinstalled', () => {
    installed.value = true;
    promptEvent.value = null;
  });
}

const offer = computed(() =>
  installOffer({
    standalone: installed.value || window.matchMedia('(display-mode: standalone)').matches,
    promptAvailable: promptEvent.value !== null,
    iosSafari: isIosSafari(navigator.userAgent, navigator.maxTouchPoints),
  }),
);

// The event serves once: the browser fires a new one when it offers installation again.
async function install(): Promise<void> {
  const event = promptEvent.value;
  if (event === null) {
    return;
  }
  promptEvent.value = null;
  await event.prompt();
  const choice = await event.userChoice;
  if (choice.outcome === 'accepted') {
    installed.value = true;
  }
}

export function useInstall(): InstallHandle {
  return { offer, install };
}

// The banner of iOS and iPadOS Safari on the Feed (PWA-04): shown at every launch until closed, then
// never again.
export function useIosInstallHint(): IosInstallHintHandle {
  hintDismissed.value ??= readIosInstallHintDismissed(browserLocalStorage());

  function dismiss(): void {
    hintDismissed.value = true;
    const storage = browserLocalStorage();
    if (storage === null) {
      return;
    }
    try {
      dismissIosInstallHint(storage);
    } catch (error) {
      console.error('The closing of the installation banner could not be stored: it lasts for this visit.', error);
    }
  }

  return { visible: computed(() => offer.value === 'ios' && hintDismissed.value !== true), dismiss };
}
