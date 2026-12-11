<script setup lang="ts">
import { shallowRef } from 'vue';
import type { ArticleDto } from '../../../shared/types/api';
import { useFavorites } from '../../composables/useFavorites';
import { markSeenElsewhere } from '../../composables/useFeed';
import type { ArticleListProps } from '../../types/article';
import type { ArticleSnapshot } from '../../types/storage';
import ArticleRow from './ArticleRow.vue';

// The rows of History and Favorites (ART-05): without the excerpt, one overflow menu open at a time.
// Opening the original or the discussion marks the article seen again (ART-06); the page shows the
// notice of a share.
defineProps<ArticleListProps>();
const emit = defineEmits<{ share: [article: ArticleDto | ArticleSnapshot] }>();
const favorites = useFavorites();
const openMenu = shallowRef<string | null>(null);

function toggleMenu(id: string): void {
  openMenu.value = openMenu.value === id ? null : id;
}
</script>

<template>
  <ul class="divide-y divide-ink/14 dark:divide-ink-dark/14">
    <ArticleRow
      v-for="article in articles"
      :key="article.id"
      :article="article"
      :favorite="favorites.ids.value.has(article.id)"
      :now="now"
      :excerpt="false"
      :menu-open="openMenu === article.id"
      @open="markSeenElsewhere(article)"
      @toggle-favorite="favorites.toggle(article)"
      @share="emit('share', article)"
      @toggle-menu="toggleMenu(article.id)"
      @close-menu="openMenu = null"
    />
  </ul>
</template>
