<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import type { VNode } from 'vue';
import { createWheelStepper } from '../../feed/wheel';
import type { FeedArticleDto } from '../../../shared/types/api';
import type { FeedPagerProps, FeedStep } from '../../types/feed';

// The vertical feed (FEED-09, FEED-10, docs/architecture.md, "Feed lifecycle"): one cover per screen
// in a container with mandatory scroll snapping, one cover per swipe, and no scroll chaining, which
// keeps the browser's pull-to-refresh off. Every cover has its slot, but only the current one and its
// neighbors are rendered, and the neighbors are inert: out of the screen, they take no focus, which
// would scroll the feed to them, and stay out of the accessibility tree. A swipe settles on a cover and is reported as `settle`; a mouse wheel or
// trackpad gesture is reported as one `step`; a change of index from outside scrolls to it.
const props = defineProps<FeedPagerProps>();
const emit = defineEmits<{ settle: [position: number]; step: [step: FeedStep] }>();
defineSlots<{ default: (scope: { item: FeedArticleDto | null }) => VNode[] }>();

// After a layout change, the browser puts the container back on the element it was snapped to (CSS
// Scroll Snap, "re-snapping after layout changes"), and scroll anchoring would follow it too. Kept
// when articles arrive before it, the state cover would be followed, and the feed would skip them:
// its key changes with the last article, so that it is replaced instead.
const stateKey = computed(() => `state:${props.items.at(-2)?.id ?? ''}`);

const scroller = useTemplateRef<HTMLElement>('scroller');
const wheelStep = createWheelStepper();
// Without scrollend (Safari), a swipe has settled once scroll events stop for this long.
const SETTLE_DELAY_MS = 120;
let settleTimer: number | undefined;
let resizeObserver: ResizeObserver | null = null;

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// The height of a cover, which is that of the container. Not clientHeight: it is rounded to a whole
// pixel, whereas a cover keeps the fractional height of the screen (a device pixel ratio of 2.625, for
// instance), and the error, multiplied by the position, would soon hide the cover the feed rests on.
function coverHeight(element: HTMLElement): number {
  return element.getBoundingClientRect().height;
}

function scrollToIndex(behavior: ScrollBehavior): void {
  const element = scroller.value;
  if (element === null) {
    return;
  }
  const height = coverHeight(element);
  if (height === 0) {
    return;
  }
  const top = props.index * height;
  if (Math.abs(element.scrollTop - top) < 1) {
    return;
  }
  element.scrollTo({ top, behavior: reducedMotion() ? 'instant' : behavior });
}

// Reports the cover the container rests on, once it is aligned on it: a finger that holds the
// container between two covers settles nothing. Snapping stops on every cover, but swipes chained
// before the snap ends can pass several covers before the scroll settles.
function settle(): void {
  const element = scroller.value;
  if (element === null) {
    return;
  }
  const height = coverHeight(element);
  if (height === 0) {
    return;
  }
  const position = Math.round(element.scrollTop / height);
  if (Math.abs(element.scrollTop - position * height) < 1 && position !== props.index) {
    emit('settle', position);
  }
}

function onScroll(): void {
  window.clearTimeout(settleTimer);
  settleTimer = window.setTimeout(settle, SETTLE_DELAY_MS);
}

function onScrollEnd(): void {
  window.clearTimeout(settleTimer);
  settle();
}

function onWheel(event: WheelEvent): void {
  // Ctrl and the wheel, or a pinch on a trackpad, zoom the page.
  if (event.ctrlKey) {
    return;
  }
  event.preventDefault();
  const step = wheelStep(event);
  if (step !== 0) {
    emit('step', step);
  }
}

watch(
  () => props.index,
  (index, previous) => {
    // One cover away: an animated step; further, after a new session for instance: a jump. After the
    // render, which may have changed the covers.
    scrollToIndex(Math.abs(index - previous) === 1 ? 'smooth' : 'instant');
  },
  { flush: 'post' },
);

onMounted(() => {
  const element = scroller.value;
  if (element === null) {
    return;
  }
  // Back on the feed, the position is where the user left it (NAV-02).
  void nextTick(() => {
    scrollToIndex('instant');
  });
  element.addEventListener('wheel', onWheel, { passive: false });
  // A new height (a notice, a rotation) moves every cover: the current one is put back in place.
  resizeObserver = new ResizeObserver(() => {
    scrollToIndex('instant');
  });
  resizeObserver.observe(element);
});

onBeforeUnmount(() => {
  window.clearTimeout(settleTimer);
  scroller.value?.removeEventListener('wheel', onWheel);
  resizeObserver?.disconnect();
});
</script>

<template>
  <div
    ref="scroller"
    class="h-full snap-y snap-mandatory overflow-y-auto overscroll-y-contain [overflow-anchor:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    @scroll.passive="onScroll"
    @scrollend="onScrollEnd"
  >
    <div
      v-for="(item, position) in items"
      :key="item?.id ?? stateKey"
      :inert="position !== index"
      class="h-full snap-start snap-always"
    >
      <slot v-if="Math.abs(position - index) <= 1" :item="item" />
    </div>
  </div>
</template>
