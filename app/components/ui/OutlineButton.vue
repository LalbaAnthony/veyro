<script setup lang="ts">
import type { OutlineButtonProps } from '../../types/ui';

// A secondary button on the near-black (DESIGN.md, Close of a notice): 44 px, 1 px outline in line on
// dark that turns to secondary ink on hover, cold-white label, an optional icon before it. The
// Filters button of Search, Reset of the filters sheet, the page actions of History and Favorites.
withDefaults(defineProps<OutlineButtonProps>(), { disabled: false, type: 'button' });
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-sm border border-shell-line px-3 text-meta font-semibold text-shell-ink transition-colors duration-150 ease-standard hover:border-shell-ink-muted disabled:opacity-40 disabled:hover:border-shell-line"
  >
    <slot name="icon" />
    <slot />
  </button>
</template>
