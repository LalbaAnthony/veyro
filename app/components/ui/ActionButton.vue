<script setup lang="ts">
import type { ActionButtonProps } from '../../types/ui';

// An action button of DESIGN.md: Favorite, Share, Discussion. Icon above the label, 72 × 54 px, no
// container at rest: a secondary action, which gains a background on hover. A toggle (Favorite)
// carries aria-pressed and fills its icon while pressed.
defineProps<ActionButtonProps>();
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    :aria-pressed="pressed"
    class="surface-cover flex h-13.5 w-18 flex-col items-center justify-center gap-1 rounded-sm text-action-label text-ink transition-colors duration-150 ease-standard hover:bg-ink/6 aria-pressed:[&_svg]:fill-current disabled:opacity-40 disabled:hover:bg-transparent dark:text-ink-dark dark:hover:bg-ink-dark/8"
  >
    <component :is="icon" />
    <span>{{ label }}</span>
  </button>
</template>
