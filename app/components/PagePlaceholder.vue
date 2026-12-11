<script setup lang="ts">
import { useI18n } from '#imports';
import type { PagePlaceholderProps } from '../types/navigation';

// The heading of a page whose content comes with a later lot (docs/delivery-plan.md).
defineProps<PagePlaceholderProps>();
const { t } = useI18n();
</script>

<template>
  <section class="px-5 py-6 expanded:px-8 expanded:py-8">
    <h1 class="text-cover-title">{{ t(titleKey) }}</h1>
  </section>
</template>
