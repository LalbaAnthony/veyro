import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { Ref } from 'vue';

// The clock of the relative dates of a list (DESIGN.md, "Typography"): minutes at the finest.
const TICK_MS = 30_000;

export function useClock(): Readonly<Ref<number>> {
  const now = ref(Date.now());
  let timer: number | undefined;

  onMounted(() => {
    timer = window.setInterval(() => {
      now.value = Date.now();
    }, TICK_MS);
  });

  onBeforeUnmount(() => {
    window.clearInterval(timer);
  });

  return now;
}
