<script setup lang="ts">
import { Bookmark, Ellipsis } from '@lucide/vue';
import { computed, useId, useTemplateRef } from 'vue';
import { useI18n } from '#imports';
import { findSource } from '../../../shared/catalog/sources';
import { formatArticleDate } from '../../article/date';
import { designIcon } from '../../navigation/icons';
import type { ArticleRowProps } from '../../types/article';
import OverflowMenu from './OverflowMenu.vue';
import ThemeCartouche from './ThemeCartouche.vue';

// The list row of DESIGN.md, for Search, History and Favorites: the cartouches and the source on the
// first line, the title as the link to the original, the date, on Search the excerpt cut at 2 lines;
// on the right, Favorite then More actions, whose overflow menu holds Share and Discussion. The four
// article actions of ART-05. The title and the excerpt carry the language of the source.
const props = defineProps<ArticleRowProps>();
const emit = defineEmits<{ open: []; toggleFavorite: []; share: []; toggleMenu: []; closeMenu: [] }>();
const { t, locale } = useI18n();
const menuId = useId();
const moreButton = useTemplateRef<HTMLButtonElement>('moreButton');

const source = computed(() => findSource(props.article.sourceId));
// A source gone from the catalog keeps the name of the local copy (SRC-06), or shows its identifier.
const sourceName = computed(() => source.value?.name ?? ('sourceName' in props.article ? props.article.sourceName : props.article.sourceId));
const date = computed(() => formatArticleDate(props.article.publishedAt, props.now, locale.value === 'fr' ? 'fr' : 'en'));

// A choice gives the focus back to the More actions button, before the menu goes away with the
// focused item; the field of the share fallback takes it next, when it opens.
function share(): void {
  moreButton.value?.focus();
  emit('closeMenu');
  emit('share');
}

// The menu closes once the link has been followed: closing it in the click would remove the link
// before its activation.
function openDiscussion(): void {
  emit('open');
  window.setTimeout(() => {
    moreButton.value?.focus();
    emit('closeMenu');
  }, 0);
}

const FAVORITE_ICON = designIcon(Bookmark);
const MORE_ICON = designIcon(Ellipsis);
const BUTTON_CLASS =
  'focus-halo flex size-12 items-center justify-center rounded-sm transition-colors duration-150 ease-standard hover:bg-ink/6 aria-pressed:[&_svg]:fill-current dark:hover:bg-ink-dark/8';
</script>

<template>
  <li class="surface-cover flex items-center gap-1 bg-cover py-3.5 pr-2 pl-4 text-ink dark:bg-cover-dark dark:text-ink-dark">
    <div class="min-w-0 flex-1">
      <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-small">
        <span v-if="source !== undefined" class="flex gap-0.5">
          <ThemeCartouche v-for="theme in source.themes" :key="theme" :theme="theme" />
        </span>
        <span>{{ sourceName }}</span>
      </p>
      <h2 class="mt-2 text-list-title break-words" :lang="source?.language">
        <a
          :href="article.url"
          target="_blank"
          rel="noopener noreferrer"
          class="relative block underline-offset-3 before:absolute before:inset-x-0 before:-inset-y-3 hover:underline"
          @click="emit('open')"
          @auxclick="emit('open')"
        >{{ article.title }}</a>
      </h2>
      <p class="mt-1 text-small text-ink-muted dark:text-ink-muted-dark">
        <time :datetime="article.publishedAt">{{ date }}</time>
      </p>
      <p
        v-if="excerpt && article.excerpt !== null && article.excerpt !== ''"
        :lang="source?.language"
        class="mt-1.5 line-clamp-2 max-w-[68ch] text-meta text-ink-muted dark:text-ink-muted-dark"
      >
        {{ article.excerpt }}
      </p>
    </div>
    <div class="flex shrink-0 flex-col">
      <button
        type="button"
        :class="BUTTON_CLASS"
        :aria-label="t('article.favorite')"
        :aria-pressed="favorite"
        @click="emit('toggleFavorite')"
      >
        <component :is="FAVORITE_ICON" />
      </button>
      <button
        ref="moreButton"
        type="button"
        :class="BUTTON_CLASS"
        :aria-label="t('list.moreActions')"
        :aria-expanded="menuOpen"
        :aria-controls="menuOpen ? menuId : undefined"
        @click="emit('toggleMenu')"
      >
        <component :is="MORE_ICON" />
      </button>
      <OverflowMenu
        v-if="menuOpen"
        :id="menuId"
        :anchor="moreButton"
        :discussion-url="article.discussionUrl"
        @share="share"
        @discussion="openDiscussion"
        @close="emit('closeMenu')"
      />
    </div>
  </li>
</template>
