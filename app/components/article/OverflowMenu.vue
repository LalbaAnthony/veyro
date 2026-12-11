<script setup lang="ts">
import { MessageSquare, Share2 } from '@lucide/vue';
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from '#imports';
import { designIcon } from '../../navigation/icons';
import type { OverflowMenuProps } from '../../types/article';

// The overflow menu of a list row (DESIGN.md): Share, then Discussion when the source has one. A
// panel anchored to the More actions button, below it, or above it when the list has no room left
// below. It closes on a choice, on Escape, on a tap outside, and when the list scrolls or the window
// resizes; Escape and a choice (ArticleRow) give the focus back to the button.
const props = defineProps<OverflowMenuProps>();
const emit = defineEmits<{ share: []; discussion: []; close: [] }>();
const { t } = useI18n();
const panel = useTemplateRef<HTMLElement>('panel');

// 4 px between the button and the panel; two 44 px items and their 4 px padding.
const GAP = 4;
const PANEL_HEIGHT = 2 * 44 + 8;

const position = shallowRef<Record<string, string>>({});

function place(): void {
  const anchor = props.anchor;
  if (anchor === null) {
    return;
  }
  const button = anchor.getBoundingClientRect();
  // The list scrolls in its own area, above the tab bar and the notices.
  const area = anchor.closest('[data-scroll-area]')?.getBoundingClientRect();
  const limit = area?.bottom ?? window.innerHeight;
  const right = `${window.innerWidth - button.right}px`;
  position.value =
    limit - button.bottom >= PANEL_HEIGHT + GAP
      ? { top: `${button.bottom + GAP}px`, right }
      : { bottom: `${window.innerHeight - button.top + GAP}px`, right };
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
    props.anchor?.focus();
  }
}

// The button toggles the menu itself: a press on it is not a tap outside.
function onPointerdown(event: PointerEvent): void {
  const target = event.target;
  if (!(target instanceof Node) || panel.value?.contains(target) === true || props.anchor?.contains(target) === true) {
    return;
  }
  emit('close');
}

function onMove(): void {
  emit('close');
}

let scrollArea: Element | null = null;

onMounted(() => {
  place();
  const first = panel.value?.querySelector('button, a');
  if (first instanceof HTMLElement) {
    first.focus();
  }
  document.addEventListener('keydown', onKeydown);
  document.addEventListener('pointerdown', onPointerdown);
  window.addEventListener('resize', onMove);
  scrollArea = props.anchor?.closest('[data-scroll-area]') ?? null;
  scrollArea?.addEventListener('scroll', onMove, { passive: true });
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
  document.removeEventListener('pointerdown', onPointerdown);
  window.removeEventListener('resize', onMove);
  scrollArea?.removeEventListener('scroll', onMove);
});

const SHARE_ICON = designIcon(Share2);
const DISCUSSION_ICON = designIcon(MessageSquare);
const ITEM_CLASS =
  'flex h-11 w-full items-center gap-3 px-4 text-meta text-ink transition-colors duration-150 ease-standard hover:bg-ink/6 dark:text-ink-dark dark:hover:bg-ink-dark/8';
</script>

<template>
  <div
    :id="id"
    ref="panel"
    class="surface-cover fixed z-10 min-w-48 rounded-sm bg-cover py-1 shadow-panel dark:bg-cover-dark"
    :style="position"
  >
    <ul>
      <li>
        <button type="button" :class="ITEM_CLASS" @click="emit('share')">
          <component :is="SHARE_ICON" class="shrink-0" />
          {{ t('article.share') }}
        </button>
      </li>
      <li v-if="discussionUrl !== null">
        <a :href="discussionUrl" target="_blank" rel="noopener noreferrer" :class="ITEM_CLASS" @click="emit('discussion')" @auxclick="emit('discussion')">
          <component :is="DISCUSSION_ICON" class="shrink-0" />
          {{ t('article.discussion') }}
        </a>
      </li>
    </ul>
  </div>
</template>
