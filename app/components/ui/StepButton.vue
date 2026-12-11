<script setup lang="ts">
import type { StepButtonProps } from '../../types/ui';

// A step button of DESIGN.md: Previous and Next, icon only with an accessible name. 48 × 54 px inside
// the cover on mobile (44 px high on a short screen); 48 × 48 px with a 1 px outline beside the cover
// on desktop.
defineProps<StepButtonProps>();

const VARIANT_CLASS = {
  cover:
    'surface-cover h-13.5 w-12 text-ink hover:bg-ink/6 disabled:hover:bg-transparent dark:text-ink-dark dark:hover:bg-ink-dark/8 short:h-11',
  shell: 'size-12 border border-shell-line text-shell-ink hover:border-shell-ink-muted disabled:hover:border-shell-line',
} as const;
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    :aria-label="label"
    class="flex items-center justify-center rounded-sm transition-colors duration-150 ease-standard disabled:opacity-40"
    :class="VARIANT_CLASS[variant]"
  >
    <component :is="icon" />
  </button>
</template>
