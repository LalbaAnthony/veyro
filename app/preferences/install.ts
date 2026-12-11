import type { InstallContext, InstallOffer } from '../types/preferences';

// iPhone, iPod and iPad, including the iPad that presents itself as a Mac and only shows itself by
// its touch screen.
const IOS_DEVICE = /\b(?:iPhone|iPod|iPad)\b/;
const MAC = /\bMacintosh\b/;
// Other browsers of iOS run WebKit too, and say so with their own token.
const OTHER_IOS_BROWSER = /\b(?:CriOS|FxiOS|EdgiOS|OPiOS)\//;

// PWA-04: Safari on iOS or iPadOS, where installation goes through Share > Add to Home Screen.
export function isIosSafari(userAgent: string, maxTouchPoints: number): boolean {
  const iosDevice = IOS_DEVICE.test(userAgent) || (MAC.test(userAgent) && maxTouchPoints > 1);
  return iosDevice && /\bSafari\//.test(userAgent) && !OTHER_IOS_BROWSER.test(userAgent);
}

export function installOffer(context: InstallContext): InstallOffer {
  if (context.standalone) {
    return 'installed';
  }
  if (context.promptAvailable) {
    return 'prompt';
  }
  return context.iosSafari ? 'ios' : 'none';
}
