<script setup lang="ts">
import { Rss, RotateCw, Settings } from '@lucide/vue';
import { computed } from 'vue';
import { useI18n } from '#imports';
import { designIcon } from '../../navigation/icons';
import { ROUTES } from '../../navigation/routes';
import type { StateCoverProps } from '../../types/feed';
import ActionButton from '../ui/ActionButton.vue';
import PrimaryButton from '../ui/PrimaryButton.vue';
import CoverBand from './CoverBand.vue';
import FeedCover from './FeedCover.vue';

// A state cover (DESIGN.md, "Cards / Containers"): the template of an article with the neutral band,
// the message in place of the title, at most one primary action. Loading, end with Refresh (FEED-12),
// offline (FEED-13), no visible source with links to Sources and Preferences (FEED-14), error with
// Retry (FEED-16), rate limiting with the delay (NFR-01).
const props = defineProps<StateCoverProps>();
const emit = defineEmits<{ refresh: []; retry: []; previous: []; next: [] }>();
const { t } = useI18n();

const message = computed(() => {
  switch (props.state) {
    case 'loading':
      return t('feed.state.loading');
    case 'end':
      return t('feed.state.end');
    case 'offline':
      return t('feed.state.offline');
    case 'no-source':
      return t('feed.state.noSource');
    case 'error':
      return t('feed.state.error');
    case 'rate-limited':
      return t('feed.state.rateLimited', { seconds: props.seconds ?? 0 });
  }
});

const ACTION_ICON = designIcon(RotateCw);
const SOURCES_ICON = designIcon(Rss);
const SETTINGS_ICON = designIcon(Settings);
</script>

<template>
  <FeedCover :can-previous="canPrevious" :can-next="canNext" @previous="emit('previous')" @next="emit('next')">
    <template #band>
      <CoverBand :fields="[]" :source="null" />
    </template>
    <h2 class="shrink-0 text-cover-title text-balance" aria-live="polite">{{ message }}</h2>
    <template #primary>
      <PrimaryButton v-if="state === 'end'" @click="emit('refresh')">
        {{ t('feed.refresh') }}
        <template #icon><component :is="ACTION_ICON" /></template>
      </PrimaryButton>
      <PrimaryButton v-else-if="state === 'error'" @click="emit('retry')">
        {{ t('feed.retry') }}
        <template #icon><component :is="ACTION_ICON" /></template>
      </PrimaryButton>
    </template>
    <template #actions>
      <template v-if="state === 'no-source'">
        <ActionButton :label="t('nav.sources')" :icon="SOURCES_ICON" :to="ROUTES.sources" />
        <ActionButton :label="t('nav.settings')" :icon="SETTINGS_ICON" :to="ROUTES.settings" />
      </template>
    </template>
  </FeedCover>
</template>
