<script setup lang="ts" generic="T extends string">
import type { SegmentedChoiceProps } from '../../types/ui';

// The segmented choice of DESIGN.md on the cover: equal 44 px segments, 8 px apart, outlined in
// secondary ink; the selected one inverted, in ink with the cover color as its text. Radio buttons
// under the segments, so that the arrow keys move the choice.
defineProps<SegmentedChoiceProps<T>>();
const emit = defineEmits<{ change: [value: T] }>();
</script>

<template>
  <div role="radiogroup" :aria-labelledby="labelledby" class="flex gap-2">
    <label
      v-for="option in options"
      :key="option.value"
      :lang="option.lang"
      class="flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-sm border border-ink-muted px-2 text-meta font-semibold text-ink-muted transition-colors duration-150 ease-standard hover:text-ink has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-cover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink dark:border-ink-muted-dark dark:text-ink-muted-dark dark:hover:text-ink-dark dark:has-[:checked]:border-ink-dark dark:has-[:checked]:bg-ink-dark dark:has-[:checked]:text-cover-dark dark:has-[:focus-visible]:outline-ink-dark"
    >
      <input type="radio" :name="name" class="sr-only" :checked="option.value === selected" @change="emit('change', option.value)">
      <span class="truncate">{{ option.label }}</span>
    </label>
  </div>
</template>
