import type { ComputedRef } from 'vue';

// Adding an excluded keyword (PREF-05): the new list, or why the entry was refused. `duplicate`
// carries the entry already listed.
export type KeywordAddition =
  | { readonly kind: 'added'; readonly keywords: string[] }
  | { readonly kind: 'empty' }
  | { readonly kind: 'too-long' }
  | { readonly kind: 'full' }
  | { readonly kind: 'duplicate'; readonly keyword: string };

export type KeywordError = Exclude<KeywordAddition, { kind: 'added' }>;

// The `beforeinstallprompt` event of Chromium, absent from the DOM typings.
export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

// What Preferences offers for installation (PWA-04): the app runs installed, the browser offers to
// install it, the steps of iOS and iPadOS Safari, or nothing.
export type InstallOffer = 'installed' | 'prompt' | 'ios' | 'none';

export interface InstallContext {
  readonly standalone: boolean;
  readonly promptAvailable: boolean;
  readonly iosSafari: boolean;
}

export interface InstallHandle {
  readonly offer: ComputedRef<InstallOffer>;
  // Opens the installation prompt of the browser, when it offers one.
  readonly install: () => Promise<void>;
}

export interface IosInstallHintHandle {
  readonly visible: ComputedRef<boolean>;
  readonly dismiss: () => void;
}
