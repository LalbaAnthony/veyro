<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from '#imports';
import { POPULARITY_LEVELS } from '../../../shared/validation/api';
import type { PopularityGaugeProps } from '../../types/feed';

// The popularity of an article on its cover (DESIGN.md, "Layout"; FEED-17): three bars rising from
// left to right on the baseline of the date, as many of them in secondary ink as its level, the
// others in the neutral band. Its accessible name, also its tooltip, reads the level out of three.
const props = defineProps<PopularityGaugeProps>();
const { t } = useI18n();

const BAR_WIDTH = 3;
const BAR_GAP = 2;
const GAUGE_HEIGHT = 11;
const GAUGE_WIDTH = POPULARITY_LEVELS.length * BAR_WIDTH + (POPULARITY_LEVELS.length - 1) * BAR_GAP;

const label = computed(() => t('article.popularity', { level: props.level, max: POPULARITY_LEVELS.length }));
const bars = computed(() =>
  POPULARITY_LEVELS.map((bar) => {
    const height = 2 + 3 * bar;
    return { bar, x: (bar - 1) * (BAR_WIDTH + BAR_GAP), y: GAUGE_HEIGHT - height, height, filled: bar <= props.level };
  }),
);
</script>

<template>
  <svg
    role="img"
    class="inline-block align-baseline"
    :width="GAUGE_WIDTH"
    :height="GAUGE_HEIGHT"
    :viewBox="`0 0 ${GAUGE_WIDTH} ${GAUGE_HEIGHT}`"
  >
    <title>{{ label }}</title>
    <rect
      v-for="{ bar, x, y, height, filled } in bars"
      :key="bar"
      :x="x"
      :y="y"
      :width="BAR_WIDTH"
      :height="height"
      :class="filled ? 'fill-ink-muted dark:fill-ink-muted-dark' : 'fill-band-neutral dark:fill-band-neutral-dark'"
    />
  </svg>
</template>
