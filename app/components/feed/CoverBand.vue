<script setup lang="ts">
import type { ThemeId } from '../../../shared/types/catalog';
import type { CoverBandProps } from '../../types/feed';

// The band of a cover (DESIGN.md, "Layout"): 22 % of the cover, between 96 and 184 px. One flat field
// per theme of the source, full width or two side by side in a 2 : 1 ratio, the theme name in
// capitals at the top left of each field, the source name at the bottom left of the first. Band text
// is near-black, white on AI violet (Ink-on-Band Rule). A state cover takes the neutral band, empty.
defineProps<CoverBandProps>();

const FIELD_CLASS = {
  dev: 'bg-theme-dev text-ink',
  security: 'bg-theme-security text-ink',
  ai: 'bg-theme-ai text-on-theme-ai',
  oss: 'bg-theme-oss text-ink',
  infra: 'bg-theme-infra text-ink',
  news: 'bg-theme-news text-ink',
} as const satisfies Record<ThemeId, string>;
</script>

<template>
  <div
    class="grid h-[clamp(96px,22%,184px)] shrink-0"
    :class="fields.length > 1 ? 'grid-cols-[2fr_1fr]' : 'grid-cols-1'"
  >
    <div v-if="fields.length === 0" class="bg-band-neutral dark:bg-band-neutral-dark" />
    <div
      v-for="(field, position) in fields"
      :key="field.theme"
      class="flex min-w-0 flex-col justify-between gap-2 px-5 pt-3.5 pb-4"
      :class="FIELD_CLASS[field.theme]"
    >
      <span class="text-band-label uppercase">{{ field.label }}</span>
      <span v-if="position === 0 && source !== null" class="text-band-source break-words">{{ source }}</span>
    </div>
  </div>
</template>
