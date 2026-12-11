<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue';
import { useI18n } from '#imports';
import type { ShareNoticesProps } from '../../types/article';
import NoticeBar from '../ui/NoticeBar.vue';

// The notices of a share (ART-08): "Link copied", or the link in a selectable field, which takes the
// focus with its whole content selected when the notice opens. Placed by the page with its other
// notices, above the tab bar.
const props = defineProps<ShareNoticesProps>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const field = useTemplateRef<HTMLInputElement>('field');

watch(
  () => [props.notice, props.link],
  async () => {
    if (props.notice !== 'manual') {
      return;
    }
    await nextTick();
    field.value?.focus();
    field.value?.select();
  },
  // The pages mount the notices with their first notice.
  { immediate: true },
);
</script>

<template>
  <NoticeBar v-if="notice === 'copied'" :close-label="t('action.close')" @close="emit('close')">
    {{ t('article.copied') }}
  </NoticeBar>
  <NoticeBar v-else-if="notice === 'manual'" :close-label="t('action.close')" @close="emit('close')">
    <label class="flex flex-col gap-2">
      {{ t('article.copyThisLink') }}
      <input
        ref="field"
        :value="link"
        readonly
        class="h-11 w-full rounded-sm border border-shell-line bg-shell px-3 text-meta text-shell-ink"
        @focus="field?.select()"
      >
    </label>
  </NoticeBar>
</template>
