import { onBeforeUnmount, onMounted } from 'vue';
import type { Ref } from 'vue';

// Cuts the text of a flex item at its last whole line, with an ellipsis, when it does not fit in the
// height its container leaves it: the title of a cover on a short screen, a phone in landscape or a
// desktop zoomed to 200 % (DESIGN.md, "Cover title"; WCAG 1.4.4). The item must be able to shrink
// (min-height 0); the text is left whole, and balanced, whenever it fits. Measured again whenever the
// container resizes or the fonts finish loading.
export function useFitLineClamp(item: Readonly<Ref<HTMLElement | null>>): void {
  let observer: ResizeObserver | null = null;
  let mounted = false;

  function fit(element: HTMLElement): void {
    // Whole text first: its height is the one the layout gives the item, its scroll height the one of
    // the text.
    element.style.removeProperty('display');
    element.style.removeProperty('overflow');
    element.style.removeProperty('-webkit-box-orient');
    element.style.removeProperty('-webkit-line-clamp');
    if (element.scrollHeight <= element.clientHeight + 1) {
      return;
    }
    const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight);
    if (!(lineHeight > 0)) {
      return;
    }
    const lines = Math.max(1, Math.floor(element.clientHeight / lineHeight));
    element.style.setProperty('display', '-webkit-box');
    element.style.setProperty('overflow', 'hidden');
    element.style.setProperty('-webkit-box-orient', 'vertical');
    element.style.setProperty('-webkit-line-clamp', String(lines));
  }

  onMounted(() => {
    mounted = true;
    const element = item.value;
    const container = element?.parentElement ?? null;
    if (element === null || container === null) {
      return;
    }
    fit(element);
    observer = new ResizeObserver(() => {
      fit(element);
    });
    observer.observe(container);
    void document.fonts.ready.then(() => {
      if (mounted) {
        fit(element);
      }
    });
  });

  onBeforeUnmount(() => {
    mounted = false;
    observer?.disconnect();
  });
}
