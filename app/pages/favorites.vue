<script setup lang="ts">
import { Download, Trash2, Upload } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from '#imports';
import { LIST_COLUMN_CLASS, LIST_NOTICES_CLASS, LIST_PAGE_CLASS } from '../article/list';
import ArticleList from '../components/article/ArticleList.vue';
import ShareNotices from '../components/article/ShareNotices.vue';
import ConfirmDialog from '../components/ui/ConfirmDialog.vue';
import NoticeBar from '../components/ui/NoticeBar.vue';
import OutlineButton from '../components/ui/OutlineButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { useClock } from '../composables/useClock';
import { useFavorites } from '../composables/useFavorites';
import { useShareNotice } from '../composables/useShareNotice';
import { downloadFile, favoritesExport, importFavoritesFile } from '../favorites/transfer';
import { designIcon } from '../navigation/icons';
import { veyroDatabase } from '../storage/database';
import { clearFavorites, readFavorites } from '../storage/favorites';
import type { FavoritesImport, FavoritesNotice, LocalListStatus } from '../types/favorites';
import type { FavoriteRecord } from '../types/storage';

// Favorites (FAV-01 to FAV-05, brief of the list pages): the local copies of the favorites, the most
// recently added first, readable offline. A favorite removed with its bookmark stays listed, its
// bookmark empty, until the page is left: a mistake is undone with one tap. Export downloads every
// favorite; Import merges an exported file without duplicates and says how it went; Clear all asks
// for confirmation.
const { t } = useI18n();
const favorites = useFavorites();
const sharing = useShareNotice();
const now = useClock();
const entries = shallowRef<readonly FavoriteRecord[]>([]);
const status = shallowRef<LocalListStatus>('loading');
const confirming = ref(false);
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');
const hasFavorites = computed(() => favorites.ids.value.size > 0);

async function load(): Promise<void> {
  try {
    entries.value = await readFavorites(await veyroDatabase());
    status.value = 'ready';
  } catch (error) {
    console.error('The favorites could not be read.', error);
    status.value = 'failed';
  }
}

onMounted(load);

// The import summary goes away on its own; an error stays until closed.
const SUMMARY_NOTICE_MS = 4000;
const notice = shallowRef<FavoritesNotice>(null);
let noticeTimer: number | undefined;

function showNotice(next: Exclude<FavoritesNotice, null>): void {
  window.clearTimeout(noticeTimer);
  notice.value = next;
  if (next.kind === 'imported') {
    noticeTimer = window.setTimeout(closeNotice, SUMMARY_NOTICE_MS);
  }
}

function closeNotice(): void {
  window.clearTimeout(noticeTimer);
  notice.value = null;
}

onBeforeUnmount(() => {
  window.clearTimeout(noticeTimer);
});

const noticeText = computed(() => {
  switch (notice.value?.kind) {
    case undefined:
      return null;
    case 'imported':
      return t('favorites.importSummary', {
        imported: t('favorites.imported', notice.value.imported),
        present: t('favorites.present', notice.value.present),
      });
    case 'empty':
      return t('favorites.importEmpty');
    case 'invalid':
      return t('favorites.importInvalid');
    case 'storage-failure':
      return t('list.storageFailure');
  }
});

async function exportAll(): Promise<void> {
  try {
    downloadFile(favoritesExport(await readFavorites(await veyroDatabase()), new Date()));
  } catch (error) {
    console.error('The favorites could not be exported.', error);
    showNotice({ kind: 'storage-failure' });
  }
}

function chooseFile(): void {
  fileInput.value?.click();
}

// A file the browser cannot read is rejected as an invalid one: nothing is imported.
async function readFile(file: File): Promise<string | null> {
  try {
    return await file.text();
  } catch (error) {
    console.warn('The imported file could not be read.', error);
    return null;
  }
}

async function importFile(event: Event): Promise<void> {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) {
    return;
  }
  const file = input.files?.[0];
  // Choosing the same file again fires the change event again.
  input.value = '';
  if (file === undefined) {
    return;
  }
  const text = await readFile(file);
  if (text === null) {
    showNotice({ kind: 'invalid' });
    return;
  }
  let outcome: FavoritesImport;
  try {
    outcome = await importFavoritesFile(await veyroDatabase(), text);
    if (outcome.kind === 'imported') {
      await favorites.reload();
      await load();
    }
  } catch (error) {
    console.error('The favorites could not be imported.', error);
    showNotice({ kind: 'storage-failure' });
    return;
  }
  showNotice(outcome);
}

async function clearAll(): Promise<void> {
  confirming.value = false;
  try {
    await clearFavorites(await veyroDatabase());
    entries.value = [];
  } catch (error) {
    console.error('The favorites could not be cleared.', error);
    showNotice({ kind: 'storage-failure' });
  }
  await favorites.reload();
}

const EXPORT_ICON = designIcon(Download);
const IMPORT_ICON = designIcon(Upload);
const TRASH_ICON = designIcon(Trash2);
const MESSAGE_CLASS = 'max-w-[68ch] px-3 pt-1 text-meta text-shell-ink';
</script>

<template>
  <div :class="LIST_PAGE_CLASS">
    <PageHeader :title="t('nav.favorites')">
      <OutlineButton :disabled="status !== 'ready' || !hasFavorites" @click="exportAll">
        <template #icon><component :is="EXPORT_ICON" class="shrink-0" /></template>
        {{ t('favorites.export') }}
      </OutlineButton>
      <OutlineButton :disabled="status === 'failed'" @click="chooseFile">
        <template #icon><component :is="IMPORT_ICON" class="shrink-0" /></template>
        {{ t('favorites.import') }}
      </OutlineButton>
      <OutlineButton :disabled="status !== 'ready' || !hasFavorites" aria-haspopup="dialog" @click="confirming = true">
        <template #icon><component :is="TRASH_ICON" class="shrink-0" /></template>
        {{ t('list.clearAll') }}
      </OutlineButton>
      <input ref="fileInput" type="file" accept=".json,application/json" class="hidden" @change="importFile">
    </PageHeader>

    <div data-scroll-area class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div :class="LIST_COLUMN_CLASS" class="pb-2 medium:pb-6 expanded:pb-8">
        <p v-if="status === 'failed'" :class="MESSAGE_CLASS">{{ t('list.storageFailure') }}</p>
        <p v-else-if="status === 'ready' && entries.length === 0" :class="MESSAGE_CLASS">{{ t('favorites.empty') }}</p>
        <ArticleList v-else-if="entries.length > 0" :articles="entries" :now="now" @share="sharing.share($event)" />
      </div>
    </div>

    <div v-if="sharing.notice.value !== null || noticeText !== null" :class="LIST_NOTICES_CLASS">
      <NoticeBar v-if="noticeText !== null" :close-label="t('action.close')" @close="closeNotice">{{ noticeText }}</NoticeBar>
      <ShareNotices :notice="sharing.notice.value" :link="sharing.link.value" @close="sharing.close()" />
    </div>

    <ConfirmDialog
      :open="confirming"
      :title="t('favorites.confirmTitle')"
      :message="t('favorites.confirmMessage')"
      :cancel-label="t('action.cancel')"
      :confirm-label="t('list.clearAll')"
      @confirm="clearAll"
      @cancel="confirming = false"
    />
  </div>
</template>
