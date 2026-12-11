import { computed, onBeforeUnmount, shallowRef } from 'vue';
import type { ArticleDto } from '../../shared/types/api';
import { browserShareDevice, shareArticle } from '../article/share';
import type { ShareNotice, ShareNoticeHandle } from '../types/article';

// The copy confirmation goes away on its own; the selectable field stays until closed.
const COPIED_NOTICE_MS = 4000;

// Share of a screen that shows articles (ART-08), with the notice that follows it; shown by
// ShareNotices.vue.
export function useShareNotice(): ShareNoticeHandle {
  const notice = shallowRef<ShareNotice>(null);
  const link = shallowRef('');
  let timer: number | undefined;

  async function share(article: ArticleDto): Promise<void> {
    const outcome = await shareArticle(article, browserShareDevice());
    window.clearTimeout(timer);
    if (outcome === 'copied') {
      notice.value = 'copied';
      timer = window.setTimeout(() => {
        notice.value = null;
      }, COPIED_NOTICE_MS);
    } else if (outcome === 'manual') {
      link.value = article.url;
      notice.value = 'manual';
    }
  }

  function close(): void {
    window.clearTimeout(timer);
    notice.value = null;
  }

  onBeforeUnmount(() => {
    window.clearTimeout(timer);
  });

  return { notice: computed(() => notice.value), link: computed(() => link.value), share, close };
}
