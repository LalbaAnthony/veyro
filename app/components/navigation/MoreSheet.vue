<script setup lang="ts">
import { X } from '@lucide/vue';
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { useI18n, useRoute } from '#imports';
import { designIcon } from '../../navigation/icons';
import { MORE_DESTINATIONS } from '../../navigation/destinations';
import type { MoreSheetProps } from '../../types/navigation';
import NavRailLink from './NavRailLink.vue';

// The sheet of the More tab (decision of the project owner, 2026-12-11): a modal dialog from the
// bottom edge, over the tab bar, listing Sources, Preferences and About. The native <dialog> traps
// the focus, closes on Escape and on the back gesture of Android, and gives the focus back to the
// More tab. It also closes on a choice, on a tap outside and on its Close button, and when the
// window reaches the sidebar layout, where the sheet has no tab.
const props = defineProps<MoreSheetProps>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const route = useRoute();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const CloseIcon = designIcon(X);
const EXPANDED = '(min-width: 1024px)';

function close(): void {
  dialog.value?.close();
}

// A click on the dialog element itself is a click on its backdrop: the content fills the element.
function closeOnBackdrop(event: MouseEvent): void {
  if (event.target === dialog.value) {
    close();
  }
}

function closeOnExpanded(event: MediaQueryListEvent): void {
  if (event.matches) {
    close();
  }
}

watch(
  () => props.open,
  (open) => {
    const element = dialog.value;
    if (element === null) {
      return;
    }
    if (open && !element.open) {
      element.showModal();
    } else if (!open && element.open) {
      element.close();
    }
  },
);

watch(() => route.path, close);

let expanded: MediaQueryList | null = null;
onMounted(() => {
  expanded = window.matchMedia(EXPANDED);
  expanded.addEventListener('change', closeOnExpanded);
});
onBeforeUnmount(() => {
  expanded?.removeEventListener('change', closeOnExpanded);
});
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="more-sheet-title"
    class="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-sm border-t border-shell-line bg-shell p-0 shadow-panel text-shell-ink backdrop:bg-shell/60"
    @close="emit('close')"
    @click="closeOnBackdrop"
  >
    <div class="px-3 pt-2 pb-[calc(--spacing(3)+env(safe-area-inset-bottom))]">
      <div class="flex items-center justify-between gap-3 pl-3">
        <h2 id="more-sheet-title" class="text-meta font-semibold text-shell-ink-muted">{{ t('nav.more') }}</h2>
        <button
          type="button"
          class="flex size-12 items-center justify-center rounded-sm text-shell-ink-muted transition-colors duration-150 ease-standard hover:bg-shell-raised hover:text-shell-ink"
          :aria-label="t('action.close')"
          @click="close"
        >
          <CloseIcon />
        </button>
      </div>
      <nav :aria-label="t('nav.more')">
        <ul class="flex flex-col gap-0.5">
          <li v-for="destination in MORE_DESTINATIONS" :key="destination.path" @click="close">
            <NavRailLink :destination="destination" />
          </li>
        </ul>
      </nav>
    </div>
  </dialog>
</template>
