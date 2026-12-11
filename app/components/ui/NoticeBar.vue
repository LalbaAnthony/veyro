<script setup lang="ts">
import type { NoticeBarProps } from '../../types/ui';

// The non-blocking notice of DESIGN.md: rate limiting, installation prompt on iOS, copy
// confirmation. A raised near-black strip, placed by its page above the tab bar, with an outlined
// Close button when it can be dismissed.
defineProps<NoticeBarProps>();
const emit = defineEmits<{ close: [] }>();
</script>

<template>
  <div role="status" class="flex items-center gap-3 rounded-sm bg-shell-raised px-3.5 py-3 text-meta text-shell-ink">
    <p class="min-w-0 flex-1">
      <slot />
    </p>
    <button
      v-if="closeLabel !== undefined"
      type="button"
      class="h-11 shrink-0 rounded-sm border border-shell-line px-3 text-meta font-semibold transition-colors duration-150 ease-standard hover:border-shell-ink-muted"
      @click="emit('close')"
    >
      {{ closeLabel }}
    </button>
  </div>
</template>
