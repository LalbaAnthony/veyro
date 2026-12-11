<script setup lang="ts">
import { useI18n } from '#imports';
import logoUrl from '../../assets/logo.svg';
import { MAIN_DESTINATIONS, MORE_DESTINATIONS } from '../../navigation/destinations';
import NavRailLink from './NavRailLink.vue';

// Desktop navigation, from 1024 px (DESIGN.md, "Navigation"): the logo and the name, the four main
// pages, a separator, then Sources, Preferences and About.
const { t } = useI18n();
</script>

<template>
  <nav :aria-label="t('nav.main')" class="w-60 flex-col gap-0.5 overflow-y-auto bg-shell p-3">
    <div class="mb-5 flex h-14 items-center gap-3 px-3">
      <img :src="logoUrl" alt="" width="32" height="32" class="size-8">
      <span class="text-button">Veyro</span>
    </div>
    <ul class="flex flex-col gap-0.5">
      <li v-for="destination in MAIN_DESTINATIONS" :key="destination.path">
        <NavRailLink :destination="destination" />
      </li>
    </ul>
    <hr class="mx-3 my-3 border-shell-line">
    <ul class="flex flex-col gap-0.5">
      <li v-for="destination in MORE_DESTINATIONS" :key="destination.path">
        <NavRailLink :destination="destination" />
      </li>
    </ul>
  </nav>
</template>
