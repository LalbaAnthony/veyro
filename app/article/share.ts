import type { ArticleDto } from '../../shared/types/api';
import type { ShareDevice, ShareOutcome } from '../types/article';

// ART-08: the native share sheet with the title and the URL of the original; without it, the URL in
// the clipboard; when copying fails too, the caller shows the URL in a selectable field.
export async function shareArticle(article: Pick<ArticleDto, 'title' | 'url'>, device: ShareDevice): Promise<ShareOutcome> {
  if (device.share !== undefined) {
    try {
      await device.share({ title: article.title, url: article.url });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
      // Refused (without a user activation, for instance) or failed: the clipboard takes over.
      console.warn('Native sharing failed; copying the link instead.', error);
    }
  }
  if (device.writeText !== undefined) {
    try {
      await device.writeText(article.url);
      return 'copied';
    } catch (error) {
      console.warn('Copying the link failed; showing it instead.', error);
    }
  }
  return 'manual';
}

// The sharing means of this browser. The clipboard is absent outside secure contexts.
export function browserShareDevice(): ShareDevice {
  return {
    share: 'share' in navigator ? (data) => navigator.share(data) : undefined,
    writeText: 'clipboard' in navigator ? (text) => navigator.clipboard.writeText(text) : undefined,
  };
}
