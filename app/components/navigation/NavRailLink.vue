<script setup lang="ts">
import { NuxtLink } from '#components';
import { useI18n } from '#imports';
import type { NavLinkProps } from '../../types/navigation';

// A navigation link of the sidebar and of the More sheet: icon then label, 44 px high, the current
// page on the raised near-black (aria-current, set by the router on the exact route).
defineProps<NavLinkProps>();
const { t } = useI18n();
</script>

<template>
  <NuxtLink
    :to="destination.path"
    class="flex h-11 items-center gap-3 rounded-sm px-3 text-meta font-semibold text-shell-ink-muted transition-colors duration-150 ease-standard hover:text-shell-ink aria-[current=page]:bg-shell-raised aria-[current=page]:text-shell-ink"
  >
    <component :is="destination.icon" class="shrink-0" />
    <span>{{ t(destination.labelKey) }}</span>
  </NuxtLink>
</template>
