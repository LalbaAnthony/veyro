<script setup lang="ts">
import { ChevronDown, ChevronUp } from '@lucide/vue';
import { useI18n } from '#imports';
import { designIcon } from '../../navigation/icons';
import type { FeedCoverProps } from '../../types/feed';
import StepButton from '../ui/StepButton.vue';

// The cover template of DESIGN.md, shared by articles and states: band, then the content from 22 px
// below it, then the action footer in the thumb zone: a row with the secondary actions on the left
// and, below the sidebar layout, Previous and Next on the right, then the primary button below it. The
// footer keeps its height without a primary action, so that nothing moves from one cover to the next
// (Fixed Template Rule). Below 500 px of height, the compact cover: shorter band, tighter spacing and
// 44 px buttons, so that the title keeps a line above the date and the actions.
defineProps<FeedCoverProps>();
const emit = defineEmits<{ previous: []; next: [] }>();
const { t } = useI18n();

const PREVIOUS_ICON = designIcon(ChevronUp);
const NEXT_ICON = designIcon(ChevronDown);
</script>

<template>
  <article
    class="surface-cover flex h-full w-full flex-col overflow-hidden bg-cover text-ink dark:bg-cover-dark dark:text-ink-dark"
  >
    <slot name="band" />
    <div class="flex min-h-0 flex-1 flex-col px-5 pt-5.5 short:pt-2.5">
      <slot />
    </div>
    <footer class="shrink-0 px-5 pt-3 pb-2 short:pt-2">
      <div class="-mx-4 flex items-center">
        <slot name="actions" />
        <div class="ml-auto flex expanded:hidden">
          <StepButton
            variant="cover"
            :label="t('feed.previous')"
            :icon="PREVIOUS_ICON"
            :disabled="!canPrevious"
            @click="emit('previous')"
          />
          <StepButton
            variant="cover"
            :label="t('feed.next')"
            :icon="NEXT_ICON"
            :disabled="!canNext"
            @click="emit('next')"
          />
        </div>
      </div>
      <div class="mt-1 h-13 short:mt-0 short:h-11">
        <slot name="primary" />
      </div>
    </footer>
  </article>
</template>
