import { describe, expect, it } from 'vitest';
import { installOffer, isIosSafari } from '../../../app/preferences/install';
import { isInstallPromptEvent } from '../../../app/validation/install';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPAD_SAFARI =
  'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
// iPadOS presents itself as a Mac by default.
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

describe('installation (PWA-04)', () => {
  it('recognizes Safari on iPhone and iPad, including an iPad that presents itself as a Mac (PWA-04)', () => {
    expect(isIosSafari(IPHONE_SAFARI, 5)).toBe(true);
    expect(isIosSafari(IPAD_SAFARI, 5)).toBe(true);
    expect(isIosSafari(MAC_SAFARI, 5)).toBe(true);
  });

  it('leaves out Safari on a Mac, the other browsers of iOS and Android (PWA-04)', () => {
    expect(isIosSafari(MAC_SAFARI, 0)).toBe(false);
    expect(isIosSafari(IPHONE_CHROME, 5)).toBe(false);
    expect(isIosSafari(ANDROID_CHROME, 5)).toBe(false);
  });

  it('offers what fits the browser: nothing once installed, the prompt of the browser, the steps of Safari (PWA-04)', () => {
    expect(installOffer({ standalone: true, promptAvailable: true, iosSafari: false })).toBe('installed');
    expect(installOffer({ standalone: true, promptAvailable: false, iosSafari: true })).toBe('installed');
    expect(installOffer({ standalone: false, promptAvailable: true, iosSafari: false })).toBe('prompt');
    expect(installOffer({ standalone: false, promptAvailable: false, iosSafari: true })).toBe('ios');
    expect(installOffer({ standalone: false, promptAvailable: false, iosSafari: false })).toBe('none');
  });

  it('recognizes the installation prompt of Chromium by its members (PWA-04)', () => {
    const prompt = Object.assign(new Event('beforeinstallprompt'), {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    });

    expect(isInstallPromptEvent(prompt)).toBe(true);
    expect(isInstallPromptEvent(new Event('beforeinstallprompt'))).toBe(false);
  });
});
