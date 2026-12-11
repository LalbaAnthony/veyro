<script setup lang="ts">
import { useI18n } from '#imports';
import logoUrl from '../assets/logo.svg';
import { SOURCES } from '../../shared/catalog/sources';
import {
  HOST_ADDRESS,
  HOST_EMAIL,
  HOST_NAME,
  PUBLICATION_DIRECTOR,
  PUBLISHER_EMAIL,
  PUBLISHER_NAME,
  PUBLISHER_URL,
} from '../about/legal';
import { LIST_COLUMN_CLASS, LIST_PAGE_CLASS } from '../article/list';
import PageHeader from '../components/ui/PageHeader.vue';

// About (ABOUT-01, ABOUT-02, brief of the settings pages): a page to read, on the near-black, in the
// reading measure. The logo appears here on the near-black only (DESIGN.md, "Brand mark").
const { t } = useI18n();

const HEADING_CLASS = 'mt-8 text-list-title text-shell-ink';
const TEXT_CLASS = 'mt-2 text-body text-shell-ink';
const LINK_CLASS =
  'underline decoration-shell-ink-muted underline-offset-3 transition-colors duration-150 ease-standard hover:decoration-shell-ink';
</script>

<template>
  <div :class="LIST_PAGE_CLASS">
    <PageHeader :title="t('nav.about')" />

    <div data-scroll-area class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div :class="LIST_COLUMN_CLASS" class="pb-6 expanded:pb-8">
        <div class="max-w-[68ch] px-3 text-shell-ink">
          <div class="flex items-center gap-4">
            <img :src="logoUrl" alt="" width="56" height="56" class="size-14 shrink-0">
            <div>
              <p class="text-list-title">Veyro</p>
              <p class="mt-0.5 text-meta text-shell-ink-muted">{{ t('about.tagline', { count: SOURCES.length }) }}</p>
            </div>
          </div>

          <section aria-labelledby="about-publisher">
            <h2 id="about-publisher" :class="HEADING_CLASS">{{ t('about.publisher') }}</h2>
            <p :class="TEXT_CLASS">{{ PUBLISHER_NAME }}</p>
            <p :class="TEXT_CLASS">{{ t('about.publisherStatement') }}</p>
          </section>

          <section aria-labelledby="about-contact">
            <h2 id="about-contact" :class="HEADING_CLASS">{{ t('about.contact') }}</h2>
            <p :class="TEXT_CLASS">
              <!-- Alone on its line: its touch area reaches 44 px (DESIGN.md). -->
              <a
                :href="`mailto:${PUBLISHER_EMAIL}`"
                :class="LINK_CLASS"
                class="relative before:absolute before:inset-x-0 before:-inset-y-3.5"
              >{{ PUBLISHER_EMAIL }}</a>
            </p>
          </section>

          <section aria-labelledby="about-director">
            <h2 id="about-director" :class="HEADING_CLASS">{{ t('about.director') }}</h2>
            <p :class="TEXT_CLASS">{{ PUBLICATION_DIRECTOR }}</p>
          </section>

          <section aria-labelledby="about-host">
            <h2 id="about-host" :class="HEADING_CLASS">{{ t('about.host') }}</h2>
            <p :class="TEXT_CLASS">
              {{ HOST_NAME }}<br>
              {{ HOST_ADDRESS }}, {{ t('about.hostCountry') }}
            </p>
            <p :class="TEXT_CLASS">
              {{ t('about.hostContact') }} <a :href="`mailto:${HOST_EMAIL}`" :class="LINK_CLASS">{{ HOST_EMAIL }}</a>
            </p>
          </section>

          <section aria-labelledby="about-privacy">
            <h2 id="about-privacy" :class="HEADING_CLASS">{{ t('about.privacy') }}</h2>
            <p :class="TEXT_CLASS">{{ t('about.privacyText') }}</p>
          </section>

          <section aria-labelledby="about-sources">
            <h2 id="about-sources" :class="HEADING_CLASS">{{ t('about.sources') }}</h2>
            <p :class="TEXT_CLASS">{{ t('about.credits') }}</p>
            <ul class="mt-0.5 grid grid-cols-1 gap-x-6 text-body medium:grid-cols-2">
              <!-- One 44 px row per credit: touch targets of DESIGN.md. -->
              <li v-for="source in SOURCES" :key="source.id" class="flex">
                <a :href="source.url" target="_blank" rel="noopener noreferrer" :class="LINK_CLASS" class="flex min-h-11 items-center">{{ source.name }}</a>
              </li>
            </ul>
          </section>

          <p class="mt-8 text-body text-shell-ink">
            {{ t('about.madeBy') }} <a :href="PUBLISHER_URL" target="_blank" rel="noopener noreferrer" :class="LINK_CLASS">{{ PUBLISHER_NAME }}</a>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
