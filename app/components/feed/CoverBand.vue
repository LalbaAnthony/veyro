<script setup lang="ts">
import { THEME_FIELD_CLASS } from '../../article/themes';
import type { CoverBandProps } from '../../types/feed';

// The band of a cover (DESIGN.md, "Layout"): 22 % of the cover, between 96 and 184 px; 60 px on a
// short screen, the source name on one line. One flat field per theme of the source, full width or two
// side by side in a 2 : 1 ratio, the theme name in capitals at the top left of each field, the source
// name at the bottom left of the first. Band text is near-black, white on AI violet (Ink-on-Band Rule). A state cover takes the neutral band, empty.
defineProps<CoverBandProps>();
</script>

<template>
  <div
    class="grid h-[clamp(96px,22%,184px)] shrink-0 short:h-15"
    :class="fields.length > 1 ? 'grid-cols-[2fr_1fr]' : 'grid-cols-1'"
  >
    <div v-if="fields.length === 0" class="bg-band-neutral dark:bg-band-neutral-dark" />
    <div
      v-for="(field, position) in fields"
      :key="field.theme"
      class="flex min-w-0 flex-col justify-between gap-2 px-5 pt-3.5 pb-4 short:gap-1 short:py-2"
      :class="THEME_FIELD_CLASS[field.theme]"
    >
      <span class="text-band-label uppercase">{{ field.label }}</span>
      <span v-if="position === 0 && source !== null" class="text-band-source break-words short:truncate short:text-list-title">{{ source }}</span>
    </div>
  </div>
</template>
