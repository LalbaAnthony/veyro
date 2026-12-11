<script setup lang="ts">
import { NuxtLink } from '#components';
import type { ActionButtonProps } from '../../types/ui';

// An action button of DESIGN.md: Favorite, Share, Discussion. Icon above the label, 72 × 54 px (44 px
// high on a short screen), no container at rest: a secondary action, which gains a background on
// hover. A toggle (Favorite) carries aria-pressed and fills its icon while pressed. With href, a link
// to another site opened in a new tab (Discussion, ART-06); with to, a link to a page of the app.
// Below 72 px when the row would not fit otherwise: three of them with Previous and Next on a 320 px
// screen (WCAG 1.4.10).
defineProps<ActionButtonProps>();

const CLASS =
  'surface-cover focus-halo flex h-13.5 w-18 min-w-0 flex-col items-center justify-center gap-1 rounded-sm text-action-label text-ink transition-colors duration-150 ease-standard hover:bg-ink/6 aria-pressed:[&_svg]:fill-current disabled:opacity-40 disabled:hover:bg-transparent dark:text-ink-dark dark:hover:bg-ink-dark/8 short:h-11';
</script>

<template>
  <a v-if="href !== undefined" :href="href" target="_blank" rel="noopener noreferrer" :class="CLASS">
    <component :is="icon" />
    <span>{{ label }}</span>
  </a>
  <NuxtLink v-else-if="to !== undefined" :to="to" :class="CLASS">
    <component :is="icon" />
    <span>{{ label }}</span>
  </NuxtLink>
  <button v-else type="button" :disabled="disabled" :aria-pressed="pressed" :class="CLASS">
    <component :is="icon" />
    <span>{{ label }}</span>
  </button>
</template>
