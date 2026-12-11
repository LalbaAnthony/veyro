<script setup lang="ts">
import { Check, X } from '@lucide/vue';
import { computed, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from '#imports';
import { LANGUAGES } from '../../../shared/catalog/languages';
import { SOURCES } from '../../../shared/catalog/sources';
import { THEMES } from '../../../shared/catalog/themes';
import type { Language, SourceId, ThemeId } from '../../../shared/types/catalog';
import { countFilters, NO_FILTERS } from '../../search/engine';
import { designIcon } from '../../navigation/icons';
import type { FiltersSheetProps, SearchFilters } from '../../types/search';
import ThemeCartouche from '../article/ThemeCartouche.vue';
import OutlineButton from '../ui/OutlineButton.vue';
import PrimaryButton from '../ui/PrimaryButton.vue';

// The filters of Search (SEARCH-04, brief of the list pages): a modal sheet from the bottom edge, a
// centered panel from 1024 px, with the language, the themes labelled by their cartouches, and the
// sources in catalog order. The choices apply when the sheet closes, whatever the way it closes: one
// request per visit. The native <dialog> traps the focus and closes on Escape and on the back gesture
// of Android; it also closes on Close, on Show results and on a tap outside.
const props = defineProps<FiltersSheetProps>();
const emit = defineEmits<{ close: [filters: SearchFilters] }>();
const { t } = useI18n();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const draft = shallowRef<SearchFilters>(props.filters);
const draftCount = computed(() => countFilters(draft.value));

watch(
  () => props.open,
  (open) => {
    const element = dialog.value;
    if (element === null) {
      return;
    }
    if (open && !element.open) {
      draft.value = props.filters;
      element.showModal();
    } else if (!open && element.open) {
      element.close();
    }
  },
);

function close(): void {
  dialog.value?.close();
}

// A click on the dialog element itself is a click on its backdrop: the content fills the element.
function closeOnBackdrop(event: MouseEvent): void {
  if (event.target === dialog.value) {
    close();
  }
}

function isChecked(event: Event): boolean {
  return event.target instanceof HTMLInputElement && event.target.checked;
}

function setLanguage(language: Language | null): void {
  draft.value = { ...draft.value, language };
}

// Kept in catalog order, so that the same choice always sends the same request.
function toggleTheme(theme: ThemeId, event: Event): void {
  const chosen = new Set<ThemeId>(draft.value.themes);
  if (isChecked(event)) {
    chosen.add(theme);
  } else {
    chosen.delete(theme);
  }
  draft.value = { ...draft.value, themes: THEMES.filter((entry) => chosen.has(entry)) };
}

function toggleSource(source: SourceId, event: Event): void {
  const chosen = new Set<SourceId>(draft.value.sources);
  if (isChecked(event)) {
    chosen.add(source);
  } else {
    chosen.delete(source);
  }
  draft.value = { ...draft.value, sources: SOURCES.filter((entry) => chosen.has(entry.id)).map((entry) => entry.id) };
}

function reset(): void {
  draft.value = NO_FILTERS;
}

const LANGUAGE_OPTIONS: readonly { readonly value: Language | null; readonly label: string | null }[] = [
  { value: null, label: null },
  ...LANGUAGES.map((language) => ({ value: language, label: language.toUpperCase() })),
];

const CLOSE_ICON = designIcon(X);
const CHECK_ICON = designIcon(Check);
const LEGEND_CLASS = 'px-3 pt-5 pb-2 text-meta font-semibold text-shell-ink-muted';
const OPTION_CLASS =
  'flex h-11 cursor-pointer items-center gap-3 rounded-sm px-3 transition-colors duration-150 ease-standard hover:bg-shell-raised';
const CHECKBOX_CLASS =
  'peer size-5 cursor-pointer appearance-none rounded-sm border border-shell-ink-muted checked:border-shell-ink checked:bg-shell-ink';
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="filters-sheet-title"
    class="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85dvh] w-full max-w-none rounded-t-sm border-t border-shell-line bg-shell p-0 text-shell-ink shadow-panel backdrop:bg-shell/60 open:flex open:flex-col expanded:inset-0 expanded:m-auto expanded:max-h-[80dvh] expanded:max-w-120 expanded:rounded-sm expanded:border"
    @close="emit('close', draft)"
    @click="closeOnBackdrop"
  >
    <div class="flex shrink-0 items-center gap-2 px-3 pt-2 pl-6">
      <h2 id="filters-sheet-title" class="flex-1 text-meta font-semibold text-shell-ink-muted">{{ t('search.filters') }}</h2>
      <OutlineButton :disabled="draftCount === 0" @click="reset">{{ t('search.reset') }}</OutlineButton>
      <button
        type="button"
        class="flex size-12 items-center justify-center rounded-sm text-shell-ink-muted transition-colors duration-150 ease-standard hover:bg-shell-raised hover:text-shell-ink"
        :aria-label="t('action.close')"
        @click="close"
      >
        <component :is="CLOSE_ICON" />
      </button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
      <fieldset>
        <legend :class="LEGEND_CLASS">{{ t('search.language') }}</legend>
        <div class="grid grid-cols-3 gap-2 px-3">
          <label
            v-for="option in LANGUAGE_OPTIONS"
            :key="option.value ?? 'all'"
            class="flex h-11 cursor-pointer items-center justify-center rounded-sm border border-shell-line text-meta font-semibold text-shell-ink-muted transition-colors duration-150 ease-standard hover:text-shell-ink has-[:checked]:border-shell-ink has-[:checked]:bg-shell-ink has-[:checked]:text-shell has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-shell-ink"
          >
            <input
              type="radio"
              name="search-language"
              class="sr-only"
              :checked="draft.language === option.value"
              @change="setLanguage(option.value)"
            >
            {{ option.label ?? t('search.allLanguages') }}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend :class="LEGEND_CLASS">{{ t('search.themes') }}</legend>
        <div class="grid grid-cols-2 gap-x-2">
          <label v-for="theme in THEMES" :key="theme" :class="OPTION_CLASS">
            <span class="relative flex size-5 shrink-0">
              <input
                type="checkbox"
                :class="CHECKBOX_CLASS"
                :checked="draft.themes.includes(theme)"
                @change="toggleTheme(theme, $event)"
              >
              <component :is="CHECK_ICON" class="pointer-events-none absolute inset-0 m-auto hidden size-4 text-shell peer-checked:block" />
            </span>
            <ThemeCartouche :theme="theme" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend :class="LEGEND_CLASS">{{ t('search.sources') }}</legend>
        <div class="grid grid-cols-1 gap-x-2 medium:grid-cols-2">
          <label v-for="source in SOURCES" :key="source.id" :class="OPTION_CLASS">
            <span class="relative flex size-5 shrink-0">
              <input
                type="checkbox"
                :class="CHECKBOX_CLASS"
                :checked="draft.sources.includes(source.id)"
                @change="toggleSource(source.id, $event)"
              >
              <component :is="CHECK_ICON" class="pointer-events-none absolute inset-0 m-auto hidden size-4 text-shell peer-checked:block" />
            </span>
            <span class="min-w-0 flex-1 truncate text-meta">{{ source.name }}</span>
            <span class="text-small text-shell-ink-muted">{{ source.language.toUpperCase() }}</span>
          </label>
        </div>
      </fieldset>
    </div>

    <div class="shrink-0 border-t border-shell-line px-3 pt-3 pb-[calc(--spacing(3)+env(safe-area-inset-bottom))] expanded:pb-3">
      <PrimaryButton surface="shell" @click="close">{{ t('search.showResults') }}</PrimaryButton>
    </div>
  </dialog>
</template>
