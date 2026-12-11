<script setup lang="ts">
import type { PrimaryButtonProps } from '../../types/ui';

// The primary button of DESIGN.md: "Open article" and the state actions (Refresh, Retry), one per
// screen, full width, 52 px, the icon after the label. Drawn on the cover: ink in light mode, light
// ink in dark mode. With href, a link to the original, opened in a new tab (ART-06).
defineProps<PrimaryButtonProps>();

const CLASS = [
  'surface-cover focus-halo inline-flex h-13 w-full items-center justify-center gap-2.5 rounded-sm px-5 text-button',
  'bg-ink text-cover transition-colors duration-150 ease-standard hover:bg-cover-dark',
  'dark:bg-ink-dark dark:text-shell dark:hover:bg-cover',
  'disabled:opacity-40 disabled:hover:bg-ink dark:disabled:hover:bg-ink-dark',
];
</script>

<template>
  <a v-if="href !== undefined" :href="href" target="_blank" rel="noopener noreferrer" :class="CLASS">
    <slot />
    <slot name="icon" />
  </a>
  <button v-else type="button" :disabled="disabled" :class="CLASS">
    <slot />
    <slot name="icon" />
  </button>
</template>
