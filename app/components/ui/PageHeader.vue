<script setup lang="ts">
import { LIST_COLUMN_CLASS } from '../../article/list';
import type { PageHeaderProps } from '../../types/ui';

// The header of History and Favorites (brief of the list pages): the visible title on the near-black,
// then the page buttons, at the end of its line from 600 px, wrapping under it below.
defineProps<PageHeaderProps>();
</script>

<template>
  <header
    class="shrink-0 pt-[calc(16px_+_env(safe-area-inset-top))] pb-4 medium:pt-[calc(24px_+_env(safe-area-inset-top))] expanded:pt-8"
  >
    <div :class="LIST_COLUMN_CLASS" class="flex flex-col gap-3 medium:flex-row medium:items-center medium:justify-between">
      <h1 class="px-3 text-cover-title">{{ title }}</h1>
      <div class="flex flex-wrap gap-2 px-3 medium:px-0">
        <slot />
      </div>
    </div>
  </header>
</template>
