<script setup lang="ts">
import { Search, SlidersHorizontal, X } from '@lucide/vue';
import { useTemplateRef } from 'vue';
import { useI18n } from '#imports';
import { MAX_SEARCH_QUERY_LENGTH } from '../../../shared/validation/api';
import { designIcon } from '../../navigation/icons';
import type { SearchBarProps } from '../../types/search';
import OutlineButton from '../ui/OutlineButton.vue';

// The header of Search (brief of the list pages): the search field, with a Clear button once it holds
// text, then the Filters button and the count of the filters chosen. Submitting sends the query at
// once and hides the keyboard (SEARCH-06). The field is 16 px, so that iOS does not zoom on it.
defineProps<SearchBarProps>();
const emit = defineEmits<{ update: [text: string]; submit: []; openFilters: [] }>();
const { t } = useI18n();
const field = useTemplateRef<HTMLInputElement>('field');

function onInput(event: Event): void {
  if (event.target instanceof HTMLInputElement) {
    emit('update', event.target.value);
  }
}

function submit(): void {
  field.value?.blur();
  emit('submit');
}

function clear(): void {
  emit('update', '');
  field.value?.focus();
}

const SEARCH_ICON = designIcon(Search);
const CLEAR_ICON = designIcon(X);
const FILTERS_ICON = designIcon(SlidersHorizontal);
</script>

<template>
  <form role="search" class="flex gap-2" @submit.prevent="submit">
    <div class="relative min-w-0 flex-1">
      <component :is="SEARCH_ICON" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-shell-ink-muted" />
      <input
        ref="field"
        type="search"
        :value="query"
        :aria-label="t('search.field')"
        :placeholder="t('search.field')"
        :maxlength="MAX_SEARCH_QUERY_LENGTH"
        enterkeyhint="search"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        class="h-11 w-full rounded-sm border border-shell-line bg-shell-raised pr-11 pl-11 text-body text-shell-ink caret-shell-ink placeholder:text-shell-ink-muted [&::-webkit-search-cancel-button]:appearance-none"
        @input="onInput"
      >
      <button
        v-if="query !== ''"
        type="button"
        class="absolute top-0 right-0 flex size-11 items-center justify-center rounded-sm text-shell-ink-muted transition-colors duration-150 ease-standard hover:text-shell-ink"
        :aria-label="t('search.clear')"
        @click="clear"
      >
        <component :is="CLEAR_ICON" />
      </button>
    </div>
    <OutlineButton aria-haspopup="dialog" @click="emit('openFilters')">
      <template #icon><component :is="FILTERS_ICON" class="shrink-0" /></template>
      {{ filterCount > 0 ? t('search.filtersCount', { count: filterCount }) : t('search.filters') }}
    </OutlineButton>
  </form>
</template>
