<script setup lang="ts">
import { useI18n } from '#imports';
import { THEME_FIELD_CLASS } from '../../article/themes';
import type { ThemeCartoucheProps } from '../../types/article';

// The cartouche of DESIGN.md: the band carried into lists, a small field in the color of the theme,
// its translated name in capitals (I18N-02), sharp corners.
defineProps<ThemeCartoucheProps>();
const { t } = useI18n();
</script>

<template>
  <span class="inline-flex h-5.5 shrink-0 items-center px-1.75 text-cartouche uppercase" :class="THEME_FIELD_CLASS[theme]">
    {{ t(`theme.${theme}`) }}
  </span>
</template>
