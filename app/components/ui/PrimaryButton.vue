<script setup lang="ts">
import { computed } from 'vue';
import type { PrimaryButtonProps } from '../../types/ui';

// The primary button of DESIGN.md: "Open article" and the state actions (Refresh, Retry), one per
// screen, full width, 52 px (44 px on the cover of a short screen), the icon after the label. On the
// cover: ink in light mode, light ink in dark mode. On the near-black (search states, filters sheet):
// light ink in both modes. With href, a link to the original, opened in a new tab (ART-06).
const props = withDefaults(defineProps<PrimaryButtonProps>(), { href: undefined, disabled: false, surface: 'cover', type: 'button' });

const BASE_CLASS =
  'focus-halo inline-flex h-13 w-full items-center justify-center gap-2.5 rounded-sm px-5 text-button transition-colors duration-150 ease-standard';

const SURFACE_CLASS = {
  cover: [
    'surface-cover bg-ink text-cover hover:bg-cover-dark short:h-11',
    'dark:bg-ink-dark dark:text-shell dark:hover:bg-cover',
    'disabled:opacity-40 disabled:hover:bg-ink dark:disabled:hover:bg-ink-dark',
  ].join(' '),
  shell: 'bg-ink-dark text-shell hover:bg-cover disabled:opacity-40 disabled:hover:bg-ink-dark',
} as const;

const classes = computed(() => [BASE_CLASS, SURFACE_CLASS[props.surface]]);
</script>

<template>
  <a v-if="href !== undefined" :href="href" target="_blank" rel="noopener noreferrer" :class="classes">
    <slot />
    <slot name="icon" />
  </a>
  <button v-else :type="type" :disabled="disabled" :class="classes">
    <slot />
    <slot name="icon" />
  </button>
</template>
