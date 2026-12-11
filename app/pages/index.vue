<script setup lang="ts">
import { ChevronDown, ChevronUp } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from '#imports';
import { browserShareDevice, shareArticle } from '../article/share';
import ArticleCover from '../components/feed/ArticleCover.vue';
import FeedPager from '../components/feed/FeedPager.vue';
import StateCover from '../components/feed/StateCover.vue';
import NoticeBar from '../components/ui/NoticeBar.vue';
import StepButton from '../components/ui/StepButton.vue';
import { useFavorites } from '../composables/useFavorites';
import { useFeed } from '../composables/useFeed';
import { stepForKey } from '../feed/keys';
import { designIcon } from '../navigation/icons';
import type { ArticleDto } from '../../shared/types/api';
import type { FeedStep } from '../types/feed';

// The feed (FEED-09 to FEED-16, DESIGN.md "Layout"): one cover per screen, between the top safe area
// and the tab bar with an 8 px near-black margin; a paperback-format cover centered on the height from
// 600 px; from 1024 px, 32 px margins and Previous and Next beside the cover. Notices sit below the
// covers, above the tab bar, and the covers make room for them rather than hide their footer.
const feed = useFeed();
const favorites = useFavorites();
const { t } = useI18n();

// The articles of the session, then the state cover that follows them.
const items = computed(() => [...feed.articles.value, null]);
const canPrevious = computed(() => feed.index.value > 0);
const canNext = computed(() => feed.current.value !== null);

function move(step: FeedStep): void {
  if (step > 0) {
    feed.next();
  } else if (step < 0) {
    feed.previous();
  }
}

// Chained swipes can land several covers away: the feed passes each article in between.
function onSettle(position: number): void {
  const target = Math.min(Math.max(position, 0), items.value.length - 1);
  while (feed.index.value < target && feed.current.value !== null) {
    feed.next();
  }
  while (feed.index.value > target) {
    feed.previous();
  }
}

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
  );
}

function onKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return;
  }
  if (isEditable(event.target) || document.querySelector('dialog[open]') !== null) {
    return;
  }
  const step = stepForKey(event.key);
  if (step !== 0) {
    event.preventDefault();
    move(step);
  }
}

// The clock of the relative dates, and of the rate limiting countdown, which ticks every second.
const now = ref(Date.now());
let clockTimer: number | undefined;
function tick(): void {
  now.value = Date.now();
  clockTimer = window.setTimeout(tick, feed.rateLimitedUntil.value === null ? 30_000 : 1000);
}
watch(feed.rateLimitedUntil, () => {
  window.clearTimeout(clockTimer);
  tick();
});
const seconds = computed(() => {
  const until = feed.rateLimitedUntil.value;
  return until === null ? null : Math.max(1, Math.ceil((until - now.value) / 1000));
});
// With articles left to read, the rate limit is a notice; without, the state cover says it (NFR-01).
const rateLimitNotice = computed(() => feed.loadState.value === 'rate-limited' && feed.current.value !== null);

// Share (ART-08): the copy confirmation goes away on its own; the selectable field stays until closed.
const COPIED_NOTICE_MS = 4000;
const shareNotice = ref<'copied' | 'manual' | null>(null);
const manualLink = shallowRef('');
const manualField = useTemplateRef<HTMLInputElement>('manualField');
let shareNoticeTimer: number | undefined;

async function share(article: ArticleDto): Promise<void> {
  const outcome = await shareArticle(article, browserShareDevice());
  window.clearTimeout(shareNoticeTimer);
  if (outcome === 'copied') {
    shareNotice.value = 'copied';
    shareNoticeTimer = window.setTimeout(() => {
      shareNotice.value = null;
    }, COPIED_NOTICE_MS);
  } else if (outcome === 'manual') {
    manualLink.value = article.url;
    shareNotice.value = 'manual';
    await nextTick();
    manualField.value?.focus();
    manualField.value?.select();
  }
}

function closeShareNotice(): void {
  window.clearTimeout(shareNoticeTimer);
  shareNotice.value = null;
}

// ART-06: opening the original or the discussion marks the article seen and adds it to the history.
function open(article: ArticleDto): void {
  void feed.markSeen(article);
}

onMounted(() => {
  tick();
  window.addEventListener('keydown', onKeydown);
  feed.activate();
});

onBeforeUnmount(() => {
  window.clearTimeout(clockTimer);
  window.clearTimeout(shareNoticeTimer);
  window.removeEventListener('keydown', onKeydown);
  feed.deactivate();
});

const PREVIOUS_ICON = designIcon(ChevronUp);
const NEXT_ICON = designIcon(ChevronDown);
</script>

<template>
  <div class="flex h-[calc(100dvh_-_60px_-_env(safe-area-inset-bottom))] flex-col expanded:h-dvh">
    <h1 class="sr-only">{{ t('nav.feed') }}</h1>
    <div class="relative min-h-0 flex-1 [container-type:size]">
      <FeedPager
        :items="items"
        :index="feed.index.value"
        class="expanded:mx-auto expanded:w-[calc((100cqh_-_64px)*11/18)] expanded:max-w-[calc(100cqw_-_160px)]"
        @settle="onSettle"
        @step="move"
      >
        <template #default="{ item }">
          <div
            class="flex h-full justify-center px-2 pt-[calc(8px_+_env(safe-area-inset-top))] pb-2 medium:px-6 medium:pt-[calc(24px_+_env(safe-area-inset-top))] medium:pb-6 expanded:px-0 expanded:py-8"
          >
            <div class="h-full w-full medium:aspect-[11/18] medium:w-auto medium:max-w-full expanded:aspect-auto expanded:w-full">
              <ArticleCover
                v-if="item !== null"
                :article="item"
                :favorite="favorites.ids.value.has(item.id)"
                :now="now"
                :can-previous="canPrevious"
                :can-next="canNext"
                @open="open(item)"
                @toggle-favorite="favorites.toggle(item)"
                @share="share(item)"
                @previous="move(-1)"
                @next="move(1)"
              />
              <StateCover
                v-else
                :state="feed.endState.value"
                :seconds="seconds"
                :can-previous="canPrevious"
                :can-next="canNext"
                @refresh="feed.refresh()"
                @retry="feed.retry()"
                @previous="move(-1)"
                @next="move(1)"
              />
            </div>
          </div>
        </template>
      </FeedPager>
      <div
        class="absolute bottom-8 hidden flex-col gap-2 expanded:flex"
        style="left: calc(50% + min((100cqh - 64px) * 11 / 36, (100cqw - 160px) / 2) + 16px)"
      >
        <StepButton variant="shell" :label="t('feed.previous')" :icon="PREVIOUS_ICON" :disabled="!canPrevious" @click="move(-1)" />
        <StepButton variant="shell" :label="t('feed.next')" :icon="NEXT_ICON" :disabled="!canNext" @click="move(1)" />
      </div>
    </div>
    <div
      v-if="rateLimitNotice || shareNotice !== null"
      class="flex shrink-0 flex-col gap-2 px-2 pb-2 medium:px-6 expanded:mx-auto expanded:w-full expanded:max-w-xl expanded:px-0 expanded:pb-8"
    >
      <NoticeBar v-if="rateLimitNotice">{{ t('feed.state.rateLimited', { seconds: seconds ?? 0 }) }}</NoticeBar>
      <NoticeBar v-if="shareNotice === 'copied'" :close-label="t('action.close')" @close="closeShareNotice">
        {{ t('article.copied') }}
      </NoticeBar>
      <NoticeBar v-if="shareNotice === 'manual'" :close-label="t('action.close')" @close="closeShareNotice">
        <label class="flex flex-col gap-2">
          {{ t('article.copyThisLink') }}
          <input
            ref="manualField"
            :value="manualLink"
            readonly
            class="h-11 w-full rounded-sm border border-shell-line bg-shell px-3 text-meta text-shell-ink"
            @focus="manualField?.select()"
          >
        </label>
      </NoticeBar>
    </div>
  </div>
</template>
