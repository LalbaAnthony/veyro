<script setup lang="ts">
import { EyeOff } from '@lucide/vue';
import { computed } from 'vue';
import { NuxtLink } from '#components';
import { useI18n } from '#imports';
import { SOURCES } from '../../shared/catalog/sources';
import { isSourceVisible, visibleSourceIds } from '../../shared/catalog/visibility';
import type { AccessType, Source } from '../../shared/types/catalog';
import { LIST_COLUMN_CLASS, LIST_PAGE_CLASS } from '../article/list';
import ThemeCartouche from '../components/article/ThemeCartouche.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import SwitchInput from '../components/ui/SwitchInput.vue';
import { usePreferences } from '../composables/usePreferences';
import { designIcon } from '../navigation/icons';
import { ROUTES } from '../navigation/routes';
import { SETTINGS_MESSAGE_CLASS, SETTINGS_PANEL_CLASS, SETTINGS_ROW_CLASS } from '../preferences/layout';
import { applyPreferences, withEnabled } from '../preferences/update';

// Sources (SRCP-01 to SRCP-04, brief of the settings pages): the catalog bundled in the app, so the
// page works offline, with a switch per source. A source switched on but hidden by the language or
// theme preferences says so, with a link to Preferences.
const { t } = useI18n();
const handle = usePreferences();
const preferences = handle.preferences;

const ACCESS_LABEL = { rss: 'RSS', atom: 'Atom', api: 'API' } as const satisfies Record<AccessType, string>;

// The root URL, shown as its host name.
const ROWS = SOURCES.map((source) => ({ source, host: new URL(source.url).hostname.replace(/^www\./, '') }));

const noVisibleSource = computed(() => visibleSourceIds(preferences.value).length === 0);

function isActive(source: Source): boolean {
  return !preferences.value.disabledSources.includes(source.id);
}

function isHidden(source: Source): boolean {
  return isActive(source) && !isSourceVisible(source, preferences.value);
}

function setActive(source: Source, active: boolean): void {
  applyPreferences(handle, {
    ...preferences.value,
    disabledSources: withEnabled(preferences.value.disabledSources, source.id, active),
  });
}

const HIDDEN_ICON = designIcon(EyeOff);
</script>

<template>
  <div :class="LIST_PAGE_CLASS">
    <PageHeader :title="t('nav.sources')" />

    <div data-scroll-area class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div :class="LIST_COLUMN_CLASS" class="pb-2 medium:pb-6 expanded:pb-8">
        <p v-if="!handle.persistent" :class="SETTINGS_MESSAGE_CLASS" class="pb-3 text-shell-ink">{{ t('settings.storageRefused') }}</p>
        <div role="status">
          <p v-if="noVisibleSource" :class="SETTINGS_MESSAGE_CLASS" class="pb-3 text-shell-ink">{{ t('settings.noVisibleSource') }}</p>
        </div>
        <p :class="SETTINGS_MESSAGE_CLASS" class="pb-3 text-shell-ink-muted">{{ t('sources.intro') }}</p>

        <ul :class="SETTINGS_PANEL_CLASS">
          <li v-for="row in ROWS" :key="row.source.id">
            <label :class="SETTINGS_ROW_CLASS">
              <span class="min-w-0 flex-1">
                <span :id="`source-${row.source.id}`" class="block text-list-title">{{ row.source.name }}</span>
                <span class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-muted dark:text-ink-muted-dark">
                  <span class="flex gap-0.5">
                    <ThemeCartouche v-for="theme in row.source.themes" :key="theme" :theme="theme" />
                  </span>
                  <span>{{ row.source.language.toUpperCase() }} · {{ ACCESS_LABEL[row.source.access] }}</span>
                  <a
                    :href="row.source.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="relative text-ink underline decoration-ink/40 underline-offset-3 transition-colors duration-150 ease-standard before:absolute before:inset-x-0 before:-inset-y-3.5 hover:decoration-ink dark:text-ink-dark dark:decoration-ink-dark/40 dark:hover:decoration-ink-dark"
                  >{{ row.host }}</a>
                </span>
                <!-- The touch areas of the two links reach past their text (DESIGN.md, "Settings row"); this one,
                     later in the page, is drawn over the end of the host name's. -->
                <NuxtLink
                  v-if="isHidden(row.source)"
                  :id="`source-${row.source.id}-hidden`"
                  :to="ROUTES.settings"
                  class="relative mt-2 inline-flex items-center gap-1.5 text-small font-semibold underline before:absolute before:inset-x-0 before:-top-1 before:-bottom-5 decoration-ink/40 underline-offset-3 hover:decoration-ink dark:decoration-ink-dark/40 dark:hover:decoration-ink-dark"
                >
                  <component :is="HIDDEN_ICON" class="size-4 shrink-0" />
                  {{ t('sources.hidden') }}
                </NuxtLink>
              </span>
              <SwitchInput
                :checked="isActive(row.source)"
                :labelledby="`source-${row.source.id}`"
                :describedby="isHidden(row.source) ? `source-${row.source.id}-hidden` : undefined"
                @change="setActive(row.source, $event)"
              />
            </label>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
