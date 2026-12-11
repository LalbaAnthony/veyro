import { onBeforeUnmount, onMounted, shallowRef } from 'vue';
import type { Ref, ShallowRef } from 'vue';

// The number of whole lines of text the box can hold, kept up to date as the box resizes: the excerpt
// of a cover is cut at the last full line, never scrolled (DESIGN.md, "Layout"). The line height is
// the computed one of the box.
export function useLineClamp(box: Readonly<Ref<HTMLElement | null>>): Readonly<ShallowRef<number>> {
  const lines = shallowRef(0);
  let observer: ResizeObserver | null = null;

  function measure(element: HTMLElement): void {
    const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight);
    lines.value = lineHeight > 0 ? Math.floor(element.clientHeight / lineHeight) : 0;
  }

  onMounted(() => {
    const element = box.value;
    if (element === null) {
      return;
    }
    measure(element);
    observer = new ResizeObserver(() => {
      measure(element);
    });
    observer.observe(element);
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
  });

  return lines;
}
