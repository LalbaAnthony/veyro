<script setup lang="ts">
import { computed, ref } from 'vue';
import { NuxtPage } from '#components';
import { useHead, useI18n, useRoute } from '#imports';
import AppSidebar from './components/navigation/AppSidebar.vue';
import AppTabBar from './components/navigation/AppTabBar.vue';
import MoreSheet from './components/navigation/MoreSheet.vue';
import { destinationAt, documentTitle } from './navigation/title';

// Layout of every page (NAV-01, DESIGN.md "Layout"): the tab bar below 1024 px, the 240 px sidebar
// from 1024 px. The document language follows the interface language, its title the current page.
const { locale, t } = useI18n();
const route = useRoute();
const title = computed(() => {
  const destination = destinationAt(route.path);
  return documentTitle(destination === undefined ? undefined : t(destination.labelKey));
});
useHead({ htmlAttrs: { lang: locale }, title });
const moreOpen = ref(false);
</script>

<template>
  <div class="min-h-dvh">
    <AppSidebar class="fixed inset-y-0 left-0 hidden expanded:flex" />
    <main class="min-h-dvh pb-[calc(--spacing(15)+env(safe-area-inset-bottom))] expanded:pb-0 expanded:pl-60">
      <NuxtPage />
    </main>
    <AppTabBar class="fixed inset-x-0 bottom-0 expanded:hidden" :more-open="moreOpen" @open-more="moreOpen = true" />
    <MoreSheet :open="moreOpen" @close="moreOpen = false" />
  </div>
</template>
