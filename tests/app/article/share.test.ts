import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shareArticle } from '../../../app/article/share';
import type { ShareDevice } from '../../../app/types/article';

const ARTICLE = { title: 'An article', url: 'https://example.com/article' };

function device(overrides: Partial<ShareDevice>): ShareDevice {
  return { share: undefined, writeText: undefined, ...overrides };
}

describe('share (ART-08)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the native share sheet with the title and the URL of the original (ART-08)', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.resolve());
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());

    expect(await shareArticle(ARTICLE, device({ share, writeText }))).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'An article', url: 'https://example.com/article' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('does nothing more when the user closes the share sheet (ART-08)', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    const share = () => Promise.reject(new DOMException('Share canceled', 'AbortError'));

    expect(await shareArticle(ARTICLE, device({ share, writeText }))).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the URL without native sharing, or when it is refused (ART-08)', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    const refused = () => Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));

    expect(await shareArticle(ARTICLE, device({ writeText }))).toBe('copied');
    expect(await shareArticle(ARTICLE, device({ share: refused, writeText }))).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://example.com/article');
  });

  it('falls back to the selectable field when copying fails or is unavailable (ART-08)', async () => {
    const failing = () => Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));

    expect(await shareArticle(ARTICLE, device({ writeText: failing }))).toBe('manual');
    expect(await shareArticle(ARTICLE, device({}))).toBe('manual');
  });
});
