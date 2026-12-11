<script setup lang="ts">
import { Ellipsis } from '@lucide/vue';
import { computed } from 'vue';
import { NuxtLink } from '#components';
import { useI18n, useRoute } from '#imports';
import { designIcon } from '../../navigation/icons';
import { MAIN_DESTINATIONS } from '../../navigation/destinations';
import { isMorePath } from '../../navigation/routes';
import type { TabBarProps } from '../../types/navigation';

// Mobile navigation, below 1024 px (DESIGN.md, "Navigation"): five tabs, More opening the sheet of
// Sources, Preferences and About. The current tab is in cold white with a mark at its top: the
// router sets aria-current on the link of the exact route; the More tab is current while the sheet
// is open or one of its pages is shown.
const props = defineProps<TabBarProps>();
const emit = defineEmits<{ openMore: [] }>();
const { t } = useI18n();
const route = useRoute();

const MoreIcon = designIcon(Ellipsis);
const moreCurrent = computed(() => props.moreOpen || isMorePath(route.path));

const TAB_CLASS = [
  'relative flex flex-col items-center justify-center gap-1 text-nav-label text-shell-ink-muted',
  'transition-colors duration-150 ease-standard hover:text-shell-ink focus-visible:-outline-offset-4',
  'before:absolute before:top-0 before:left-1/2 before:h-0.75 before:w-6 before:-translate-x-1/2 before:bg-shell-ink before:opacity-0',
  'aria-[current=page]:text-shell-ink aria-[current=page]:before:opacity-100',
  'data-[current=true]:text-shell-ink data-[current=true]:before:opacity-100',
];
</script>

<template>
  <nav :aria-label="t('nav.main')" class="bg-shell pb-[env(safe-area-inset-bottom)]">
    <ul class="grid h-15 grid-cols-5">
      <li v-for="destination in MAIN_DESTINATIONS" :key="destination.path" class="flex">
        <NuxtLink :to="destination.path" :class="TAB_CLASS" class="flex-1">
          <component :is="destination.icon" />
          <span>{{ t(destination.labelKey) }}</span>
        </NuxtLink>
      </li>
      <li class="flex">
        <button
          type="button"
          :class="TAB_CLASS"
          class="flex-1"
          :data-current="moreCurrent"
          aria-haspopup="dialog"
          :aria-expanded="moreOpen"
          @click="emit('openMore')"
        >
          <MoreIcon />
          <span>{{ t('nav.more') }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>
