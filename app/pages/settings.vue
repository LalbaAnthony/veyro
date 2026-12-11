<script setup lang="ts">
import { Download, X } from '@lucide/vue';
import { computed, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from '#imports';
import { LANGUAGES } from '../../shared/catalog/languages';
import { THEMES } from '../../shared/catalog/themes';
import { visibleSourceIds } from '../../shared/catalog/visibility';
import type { Language, ThemeId } from '../../shared/types/catalog';
import { MAX_EXCLUDED_KEYWORDS, MAX_KEYWORD_LENGTH } from '../../shared/validation/api';
import { LIST_COLUMN_CLASS, LIST_PAGE_CLASS } from '../article/list';
import ThemeCartouche from '../components/article/ThemeCartouche.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import SegmentedChoice from '../components/ui/SegmentedChoice.vue';
import SwitchInput from '../components/ui/SwitchInput.vue';
import { useInstall } from '../composables/useInstall';
import { useLocaleChoice } from '../composables/useLocaleChoice';
import { usePreferences } from '../composables/usePreferences';
import { designIcon } from '../navigation/icons';
import { addKeyword, removeKeyword } from '../preferences/keywords';
import {
  SETTINGS_HEADING_CLASS,
  SETTINGS_MESSAGE_CLASS,
  SETTINGS_PANEL_CLASS,
  SETTINGS_ROW_CLASS,
} from '../preferences/layout';
import { applyPreferences, withEnabled } from '../preferences/update';
import type { LocaleChoice } from '../types/locale';
import type { KeywordError } from '../types/preferences';
import type { SegmentOption } from '../types/ui';

// Preferences (PREF-01 to PREF-05, PREF-08, PWA-04, brief of the settings pages): every change
// applies at once, nothing to save. Source activation lives on the Sources page.
const { t } = useI18n();
const handle = usePreferences();
const preferences = handle.preferences;
const localeChoice = useLocaleChoice();
const installation = useInstall();

const noVisibleSource = computed(() => visibleSourceIds(preferences.value).length === 0);

// Interface language (PREF-08): language names in their own language.
const LOCALE_OPTIONS = computed<readonly SegmentOption<LocaleChoice>[]>(() => [
  { value: 'auto', label: t('settings.automatic') },
  { value: 'fr', label: 'Français', lang: 'fr' },
  { value: 'en', label: 'English', lang: 'en' },
]);

function setLanguage(language: Language, active: boolean): void {
  applyPreferences(handle, {
    ...preferences.value,
    disabledLanguages: withEnabled(preferences.value.disabledLanguages, language, active),
  });
}

function setTheme(theme: ThemeId, active: boolean): void {
  applyPreferences(handle, {
    ...preferences.value,
    disabledThemes: withEnabled(preferences.value.disabledThemes, theme, active),
  });
}

// Excluded keywords (PREF-05).
const keywordInput = shallowRef('');
const keywordError = shallowRef<KeywordError | null>(null);
const keywordField = useTemplateRef<HTMLInputElement>('keywordField');
const keywords = computed(() => preferences.value.excludedKeywords);
const keywordsFull = computed(() => keywords.value.length >= MAX_EXCLUDED_KEYWORDS);

const keywordMessage = computed(() => {
  if (keywordsFull.value) {
    return t('settings.keywordsFull', { max: MAX_EXCLUDED_KEYWORDS });
  }
  switch (keywordError.value?.kind) {
    case 'too-long':
      return t('settings.keywordTooLong', { max: MAX_KEYWORD_LENGTH });
    case 'duplicate':
      return t('settings.keywordDuplicate', { keyword: keywordError.value.keyword });
    case 'full':
      return t('settings.keywordsFull', { max: MAX_EXCLUDED_KEYWORDS });
    case 'empty':
    case undefined:
      return null;
  }
});

function onKeywordInput(): void {
  keywordError.value = null;
}

function submitKeyword(): void {
  const outcome = addKeyword(keywords.value, keywordInput.value);
  if (outcome.kind !== 'added') {
    keywordError.value = outcome;
    return;
  }
  applyPreferences(handle, { ...preferences.value, excludedKeywords: outcome.keywords });
  keywordInput.value = '';
  keywordError.value = null;
}

function deleteKeyword(keyword: string): void {
  applyPreferences(handle, { ...preferences.value, excludedKeywords: removeKeyword(keywords.value, keyword) });
  keywordError.value = null;
  // The removed entry took the focus with it.
  keywordField.value?.focus();
}

async function install(): Promise<void> {
  try {
    await installation.install();
  } catch (error) {
    console.error('The installation prompt failed.', error);
  }
}

const INSTALL_ICON = designIcon(Download);
const REMOVE_ICON = designIcon(X);
const COVER_BUTTON_CLASS =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-sm border border-ink-muted px-4 text-meta font-semibold text-ink transition-colors duration-150 ease-standard hover:border-ink disabled:opacity-40 disabled:hover:border-ink-muted dark:border-ink-muted-dark dark:text-ink-dark dark:hover:border-ink-dark dark:disabled:hover:border-ink-muted-dark';
const COVER_TEXT_CLASS = 'max-w-[68ch] text-meta text-ink-muted dark:text-ink-muted-dark';
</script>

<template>
  <div :class="LIST_PAGE_CLASS">
    <PageHeader :title="t('nav.settings')" />

    <!-- Positioned, so that its sr-only elements scroll with it rather than overflow the document. -->
    <div data-scroll-area class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div :class="LIST_COLUMN_CLASS" class="pb-2 medium:pb-6 expanded:pb-8">
        <p v-if="!handle.persistent" :class="SETTINGS_MESSAGE_CLASS" class="pb-6 text-shell-ink">{{ t('settings.storageRefused') }}</p>
        <div role="status">
          <p v-if="noVisibleSource" :class="SETTINGS_MESSAGE_CLASS" class="pb-6 text-shell-ink">{{ t('settings.noVisibleSource') }}</p>
        </div>

        <div class="flex flex-col gap-6">
          <section aria-labelledby="settings-interface-language">
            <h2 id="settings-interface-language" :class="SETTINGS_HEADING_CLASS">{{ t('settings.interfaceLanguage') }}</h2>
            <div :class="SETTINGS_PANEL_CLASS" class="p-4">
              <SegmentedChoice
                class="max-w-120"
                name="interface-language"
                labelledby="settings-interface-language"
                :options="LOCALE_OPTIONS"
                :selected="localeChoice.choice.value"
                @change="localeChoice.choose($event)"
              />
            </div>
          </section>

          <section aria-labelledby="settings-article-languages">
            <h2 id="settings-article-languages" :class="SETTINGS_HEADING_CLASS">{{ t('settings.articleLanguages') }}</h2>
            <ul :class="SETTINGS_PANEL_CLASS">
              <li v-for="language in LANGUAGES" :key="language">
                <label :class="SETTINGS_ROW_CLASS">
                  <span class="min-w-0 flex-1 text-meta font-semibold">{{ t(`settings.language.${language}`) }}</span>
                  <SwitchInput
                    :checked="!preferences.disabledLanguages.includes(language)"
                    @change="setLanguage(language, $event)"
                  />
                </label>
              </li>
            </ul>
          </section>

          <section aria-labelledby="settings-themes">
            <h2 id="settings-themes" :class="SETTINGS_HEADING_CLASS">{{ t('settings.themes') }}</h2>
            <ul :class="SETTINGS_PANEL_CLASS">
              <li v-for="theme in THEMES" :key="theme">
                <label :class="SETTINGS_ROW_CLASS">
                  <span class="min-w-0 flex-1"><ThemeCartouche :theme="theme" /></span>
                  <SwitchInput :checked="!preferences.disabledThemes.includes(theme)" @change="setTheme(theme, $event)" />
                </label>
              </li>
            </ul>
          </section>

          <section aria-labelledby="settings-keywords">
            <h2 id="settings-keywords" :class="SETTINGS_HEADING_CLASS">{{ t('settings.keywords') }}</h2>
            <div :class="SETTINGS_PANEL_CLASS">
              <div class="p-4">
                <p id="settings-keywords-help" :class="COVER_TEXT_CLASS">{{ t('settings.keywordsHelp') }}</p>
                <form class="mt-3 flex gap-2" @submit.prevent="submitKeyword">
                  <label for="settings-keyword-field" class="sr-only">{{ t('settings.keywordField') }}</label>
                  <input
                    id="settings-keyword-field"
                    ref="keywordField"
                    v-model="keywordInput"
                    type="text"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    enterkeyhint="done"
                    :placeholder="t('settings.keywordField')"
                    :disabled="keywordsFull"
                    :aria-invalid="keywordError !== null && keywordError.kind !== 'empty'"
                    aria-describedby="settings-keywords-help settings-keywords-message"
                    class="h-11 min-w-0 flex-1 rounded-sm border border-ink-muted bg-transparent px-3 text-body text-ink placeholder:text-ink-muted disabled:opacity-40 aria-[invalid=true]:border-danger dark:border-ink-muted-dark dark:text-ink-dark dark:placeholder:text-ink-muted-dark dark:aria-[invalid=true]:border-danger-dark"
                    @input="onKeywordInput"
                  >
                  <button type="submit" :class="COVER_BUTTON_CLASS" :disabled="keywordsFull || keywordInput.trim() === ''">
                    {{ t('settings.add') }}
                  </button>
                </form>
                <div class="mt-2 flex items-start gap-3 text-small">
                  <p id="settings-keywords-message" role="status" class="min-w-0 flex-1 text-danger dark:text-danger-dark">{{ keywordMessage }}</p>
                  <p class="shrink-0 text-ink-muted tabular-nums dark:text-ink-muted-dark">
                    {{ t('settings.keywordCount', { count: keywords.length, max: MAX_EXCLUDED_KEYWORDS }) }}
                  </p>
                </div>
              </div>
              <ul v-if="keywords.length > 0" class="divide-y divide-ink/14 dark:divide-ink-dark/14">
                <li v-for="keyword in keywords" :key="keyword" class="flex items-center gap-2 py-1 pr-2 pl-4">
                  <span class="min-w-0 flex-1 text-meta break-words">{{ keyword }}</span>
                  <button
                    type="button"
                    class="flex size-12 shrink-0 items-center justify-center rounded-sm transition-colors duration-150 ease-standard hover:bg-ink/6 dark:hover:bg-ink-dark/8"
                    :aria-label="t('settings.remove', { keyword })"
                    @click="deleteKeyword(keyword)"
                  >
                    <component :is="REMOVE_ICON" />
                  </button>
                </li>
              </ul>
            </div>
          </section>

          <section v-if="installation.offer.value !== 'none'" aria-labelledby="settings-installation">
            <h2 id="settings-installation" :class="SETTINGS_HEADING_CLASS">{{ t('settings.installation') }}</h2>
            <div :class="SETTINGS_PANEL_CLASS" class="p-4">
              <template v-if="installation.offer.value === 'prompt'">
                <p :class="COVER_TEXT_CLASS">{{ t('settings.installPrompt') }}</p>
                <button type="button" :class="COVER_BUTTON_CLASS" class="mt-3" @click="install">
                  <component :is="INSTALL_ICON" class="shrink-0" />
                  {{ t('settings.install') }}
                </button>
              </template>
              <p v-else-if="installation.offer.value === 'ios'" :class="COVER_TEXT_CLASS">{{ t('settings.installIos') }}</p>
              <p v-else :class="COVER_TEXT_CLASS">{{ t('settings.installed') }}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>
