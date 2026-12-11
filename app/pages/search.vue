<script setup lang="ts">
import { RotateCw } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from '#imports';
import type { ArticleDto } from '../../shared/types/api';
import ArticleRow from '../components/article/ArticleRow.vue';
import ShareNotices from '../components/article/ShareNotices.vue';
import FiltersSheet from '../components/search/FiltersSheet.vue';
import SearchBar from '../components/search/SearchBar.vue';
import PrimaryButton from '../components/ui/PrimaryButton.vue';
import { useFavorites } from '../composables/useFavorites';
import { markSeenElsewhere } from '../composables/useFeed';
import { savedSearchScroll, saveSearchScroll, useSearch } from '../composables/useSearch';
import { useShareNotice } from '../composables/useShareNotice';
import { designIcon } from '../navigation/icons';
import { countFilters } from '../search/engine';
import type { SearchFilters } from '../types/search';

// Search (SEARCH-01 to SEARCH-08, brief of the list pages): the field and the Filters button at the
// top, then the results in one column of list rows, loaded page by page as the end of the list comes
// near. The results scroll in their own area, between the header and the notices, so that the header
// stays in place and the notices never cover a row. The search, its results and their scroll
// position stay while the app is open.
const search = useSearch();
const favorites = useFavorites();
const sharing = useShareNotice();
const { t } = useI18n();

const scrollArea = useTemplateRef<HTMLElement>('scrollArea');
const filtersOpen = ref(false);
const openMenu = shallowRef<string | null>(null);
const filterCount = computed(() => countFilters(search.filters.value));

// The next page loads when less than this distance is left to scroll.
const LOAD_MORE_DISTANCE_PX = 800;

function loadMoreIfNear(): void {
  const area = scrollArea.value;
  if (area !== null && area.scrollHeight - area.scrollTop - area.clientHeight < LOAD_MORE_DISTANCE_PX) {
    search.loadMore();
  }
}

// A page shorter than the area triggers no scroll: the next one is checked once it is shown.
watch(
  () => search.results.value.length,
  async () => {
    await nextTick();
    loadMoreIfNear();
  },
);

// A new search starts at the top of its results.
watch(search.generation, () => {
  openMenu.value = null;
  scrollArea.value?.scrollTo({ top: 0 });
});

function applyFilters(filters: SearchFilters): void {
  filtersOpen.value = false;
  search.setFilters(filters);
}

// ART-06: opening the original or the discussion marks the article seen and adds it to the history.
function open(article: ArticleDto): void {
  void markSeenElsewhere(article);
}

function toggleMenu(id: string): void {
  openMenu.value = openMenu.value === id ? null : id;
}

// The clock of the relative dates, and of the rate limiting countdown, which ticks every second.
const now = ref(Date.now());
let clockTimer: number | undefined;
function tick(): void {
  now.value = Date.now();
  clockTimer = window.setTimeout(tick, search.rateLimitedUntil.value === null ? 30_000 : 1000);
}
watch(search.rateLimitedUntil, () => {
  window.clearTimeout(clockTimer);
  tick();
});
const seconds = computed(() => {
  const until = search.rateLimitedUntil.value;
  return until === null ? 0 : Math.max(1, Math.ceil((until - now.value) / 1000));
});

// The message of the results area, announced as it changes.
const statusMessage = computed(() => {
  switch (search.status.value) {
    case 'idle':
    case 'results':
      return null;
    case 'too-short':
      return t('search.tooShort');
    case 'searching':
      return t('search.searching');
    case 'empty':
      return search.filtered.value ? `${t('search.noResult')} ${t('search.removeFilters')}` : t('search.noResult');
    case 'offline':
      return t('search.offline');
    case 'error':
      return t('feed.state.error');
    case 'rate-limited':
      return t('feed.state.rateLimited', { seconds: seconds.value });
  }
});

// The message at the end of the list, about its next page.
const moreMessage = computed(() => {
  switch (search.more.value) {
    case 'idle':
      return search.capped.value ? t('search.capped') : null;
    case 'loading':
      return t('feed.state.loading');
    case 'offline':
      return t('search.offline');
    case 'error':
      return t('feed.state.error');
    case 'rate-limited':
      return t('feed.state.rateLimited', { seconds: seconds.value });
  }
});

onMounted(async () => {
  tick();
  await nextTick();
  scrollArea.value?.scrollTo({ top: savedSearchScroll() });
});

onBeforeUnmount(() => {
  window.clearTimeout(clockTimer);
  saveSearchScroll(scrollArea.value?.scrollTop ?? 0);
});

const RETRY_ICON = designIcon(RotateCw);
const COLUMN_CLASS = 'mx-auto w-full px-2 medium:px-6 expanded:max-w-180 expanded:px-0';
</script>

<template>
  <div class="flex h-[calc(100dvh_-_60px_-_env(safe-area-inset-bottom))] flex-col expanded:h-dvh">
    <h1 class="sr-only">{{ t('nav.search') }}</h1>
    <div class="shrink-0 pt-[calc(8px_+_env(safe-area-inset-top))] pb-2 medium:pt-[calc(24px_+_env(safe-area-inset-top))] medium:pb-3 expanded:pt-8">
      <SearchBar
        :class="COLUMN_CLASS"
        :query="search.query.value"
        :filter-count="filterCount"
        @update="search.setQuery"
        @submit="search.submit()"
        @open-filters="filtersOpen = true"
      />
    </div>

    <div ref="scrollArea" data-scroll-area class="min-h-0 flex-1 overflow-y-auto overscroll-contain" @scroll.passive="loadMoreIfNear">
      <div :class="COLUMN_CLASS" class="pb-2 medium:pb-6 expanded:pb-8">
        <div v-if="search.status.value === 'idle'" class="max-w-[68ch] px-3 pt-4 text-meta">
          <p class="text-shell-ink">{{ t('search.help.scope') }}</p>
          <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt class="font-semibold text-shell-ink">{{ t('search.help.phraseExample') }}</dt>
            <dd class="text-shell-ink-muted">{{ t('search.help.phrase') }}</dd>
            <dt class="font-semibold text-shell-ink">{{ t('search.help.excludeExample') }}</dt>
            <dd class="text-shell-ink-muted">{{ t('search.help.exclude') }}</dd>
            <dt class="font-semibold text-shell-ink">{{ t('search.help.eitherExample') }}</dt>
            <dd class="text-shell-ink-muted">{{ t('search.help.either') }}</dd>
          </dl>
        </div>

        <!-- Always in the page, so that screen readers announce each message as it comes. -->
        <p
          role="status"
          class="max-w-[68ch] px-3 text-meta text-shell-ink"
          :class="statusMessage === null ? '' : search.results.value.length > 0 ? 'pt-1 pb-3' : 'pt-4'"
        >
          {{ statusMessage ?? '' }}
        </p>

        <div v-if="search.status.value === 'error'" class="mt-4 px-3 expanded:max-w-90">
          <PrimaryButton surface="shell" @click="search.retry()">
            {{ t('feed.retry') }}
            <template #icon><component :is="RETRY_ICON" /></template>
          </PrimaryButton>
        </div>

        <ul v-if="search.results.value.length > 0" class="divide-y divide-ink/14 dark:divide-ink-dark/14" :aria-busy="search.status.value === 'searching'">
          <ArticleRow
            v-for="article in search.results.value"
            :key="article.id"
            :article="article"
            :favorite="favorites.ids.value.has(article.id)"
            :now="now"
            excerpt
            :menu-open="openMenu === article.id"
            @open="open(article)"
            @toggle-favorite="favorites.toggle(article)"
            @share="sharing.share(article)"
            @toggle-menu="toggleMenu(article.id)"
            @close-menu="openMenu = null"
          />
        </ul>

        <template v-if="search.results.value.length > 0 && moreMessage !== null">
          <p role="status" class="max-w-[68ch] px-3 pt-4 text-meta text-shell-ink">{{ moreMessage }}</p>
          <div v-if="search.more.value === 'error'" class="mt-4 px-3 expanded:max-w-90">
            <PrimaryButton surface="shell" @click="search.retry()">
              {{ t('feed.retry') }}
              <template #icon><component :is="RETRY_ICON" /></template>
            </PrimaryButton>
          </div>
        </template>
      </div>
    </div>

    <div
      v-if="sharing.notice.value !== null"
      class="flex shrink-0 flex-col gap-2 px-2 pb-2 medium:px-6 expanded:mx-auto expanded:w-full expanded:max-w-xl expanded:px-0 expanded:pb-8"
    >
      <ShareNotices :notice="sharing.notice.value" :link="sharing.link.value" @close="sharing.close()" />
    </div>

    <FiltersSheet :open="filtersOpen" :filters="search.filters.value" @close="applyFilters" />
  </div>
</template>
