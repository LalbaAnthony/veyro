<script setup lang="ts">
import { ArrowUpRight, Bookmark, MessageSquare, Share2 } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import { useI18n } from '#imports';
import { findSource } from '../../../shared/catalog/sources';
import { formatArticleDate } from '../../article/date';
import { useFitLineClamp } from '../../composables/useFitLineClamp';
import { useLineClamp } from '../../composables/useLineClamp';
import { designIcon } from '../../navigation/icons';
import type { BandField } from '../../types/article';
import type { ArticleCoverProps } from '../../types/feed';
import ActionButton from '../ui/ActionButton.vue';
import PrimaryButton from '../ui/PrimaryButton.vue';
import CoverBand from './CoverBand.vue';
import FeedCover from './FeedCover.vue';
import PopularityGauge from './PopularityGauge.vue';

// An article in the cover template (DESIGN.md): the band of its source, the title in the language of
// the source, the rule, the date followed by the popularity gauge (absent without a popularity), the
// excerpt cut at the last full line, then Favorite, Share, Discussion (last, absent without a
// discussion link) and "Open article" below them.
const props = defineProps<ArticleCoverProps>();
const emit = defineEmits<{ open: []; toggleFavorite: []; share: []; previous: []; next: [] }>();
const { t, locale } = useI18n();

const source = computed(() => findSource(props.article.sourceId));
const fields = computed<BandField[]>(() =>
  (source.value?.themes ?? []).slice(0, 2).map((theme) => ({ theme, label: t(`theme.${theme}`) })),
);
const date = computed(() => formatArticleDate(props.article.publishedAt, props.now, locale.value === 'fr' ? 'fr' : 'en'));

const excerptBox = useTemplateRef<HTMLElement>('excerptBox');
const lines = useLineClamp(excerptBox);
// On a short screen, the title gives way to the date and the actions rather than covering them.
useFitLineClamp(useTemplateRef<HTMLElement>('title'));

const OPEN_ICON = designIcon(ArrowUpRight);
const FAVORITE_ICON = designIcon(Bookmark);
const SHARE_ICON = designIcon(Share2);
const DISCUSSION_ICON = designIcon(MessageSquare);
</script>

<template>
  <FeedCover :can-previous="canPrevious" :can-next="canNext" @previous="emit('previous')" @next="emit('next')">
    <template #band>
      <CoverBand :fields="fields" :source="source?.name ?? article.sourceId" />
    </template>
    <h2 ref="title" :lang="source?.language" class="min-h-0 text-cover-title text-balance break-words">{{ article.title }}</h2>
    <hr class="mt-4 shrink-0 border-ink short:mt-2.5 dark:border-ink-dark" >
    <p class="mt-3 shrink-0 text-meta text-ink-muted short:mt-2 dark:text-ink-muted-dark">
      <time :datetime="article.publishedAt">{{ date }}</time>
      <PopularityGauge v-if="article.popularity !== null" class="ml-3" :level="article.popularity" />
    </p>
    <div ref="excerptBox" class="mt-3 min-h-0 flex-1 overflow-hidden text-body">
      <p
        v-if="article.excerpt !== null && lines > 0"
        :lang="source?.language"
        class="max-w-[68ch] overflow-hidden text-ink-muted [display:-webkit-box] [-webkit-box-orient:vertical] dark:text-ink-muted-dark"
        :style="{ '-webkit-line-clamp': String(lines) }"
      >
        {{ article.excerpt }}
      </p>
    </div>
    <template #primary>
      <PrimaryButton :href="article.url" @click="emit('open')" @auxclick="emit('open')">
        {{ t('article.open') }}
        <template #icon><component :is="OPEN_ICON" /></template>
      </PrimaryButton>
    </template>
    <template #actions>
      <ActionButton
        :label="t('article.favorite')"
        :icon="FAVORITE_ICON"
        :pressed="favorite"
        @click="emit('toggleFavorite')"
      />
      <ActionButton :label="t('article.share')" :icon="SHARE_ICON" @click="emit('share')" />
      <ActionButton
        v-if="article.discussionUrl !== null"
        :label="t('article.discussion')"
        :icon="DISCUSSION_ICON"
        :href="article.discussionUrl"
        @click="emit('open')"
        @auxclick="emit('open')"
      />
    </template>
  </FeedCover>
</template>
