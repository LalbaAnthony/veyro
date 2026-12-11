<script setup lang="ts">
import { Trash2 } from '@lucide/vue';
import { onMounted, ref, shallowRef } from 'vue';
import { useI18n } from '#imports';
import { LIST_COLUMN_CLASS, LIST_NOTICES_CLASS, LIST_PAGE_CLASS } from '../article/list';
import ArticleList from '../components/article/ArticleList.vue';
import ShareNotices from '../components/article/ShareNotices.vue';
import ConfirmDialog from '../components/ui/ConfirmDialog.vue';
import OutlineButton from '../components/ui/OutlineButton.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import { useClock } from '../composables/useClock';
import { useShareNotice } from '../composables/useShareNotice';
import { designIcon } from '../navigation/icons';
import { veyroDatabase } from '../storage/database';
import { clearHistory, readHistory } from '../storage/history';
import type { LocalListStatus } from '../types/favorites';
import type { HistoryRecord } from '../types/storage';

// History (HIST-01 to HIST-07, brief of the list pages): the local copies of the seen articles, the
// most recently seen first, readable offline. The list is read when the page opens: an article opened
// from here moves to the top on the next visit, not under the finger (HIST-02). Clear all, after
// confirmation, leaves the seen articles alone (HIST-04); there is no individual deletion (HIST-05).
const { t } = useI18n();
const sharing = useShareNotice();
const now = useClock();
const entries = shallowRef<readonly HistoryRecord[]>([]);
const status = shallowRef<LocalListStatus>('loading');
const confirming = ref(false);

onMounted(async () => {
  try {
    entries.value = await readHistory(await veyroDatabase());
    status.value = 'ready';
  } catch (error) {
    console.error('The history could not be read.', error);
    status.value = 'failed';
  }
});

async function clearAll(): Promise<void> {
  confirming.value = false;
  try {
    await clearHistory(await veyroDatabase());
    entries.value = [];
  } catch (error) {
    console.error('The history could not be cleared.', error);
    status.value = 'failed';
  }
}

const TRASH_ICON = designIcon(Trash2);
const MESSAGE_CLASS = 'max-w-[68ch] px-3 pt-1 text-meta text-shell-ink';
</script>

<template>
  <div :class="LIST_PAGE_CLASS">
    <PageHeader :title="t('nav.history')">
      <OutlineButton :disabled="status !== 'ready' || entries.length === 0" aria-haspopup="dialog" @click="confirming = true">
        <template #icon><component :is="TRASH_ICON" class="shrink-0" /></template>
        {{ t('list.clearAll') }}
      </OutlineButton>
    </PageHeader>

    <div data-scroll-area class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div :class="LIST_COLUMN_CLASS" class="pb-2 medium:pb-6 expanded:pb-8">
        <p v-if="status === 'failed'" :class="MESSAGE_CLASS">{{ t('list.storageFailure') }}</p>
        <p v-else-if="status === 'ready' && entries.length === 0" :class="MESSAGE_CLASS">{{ t('history.empty') }}</p>
        <ArticleList v-else-if="entries.length > 0" :articles="entries" :now="now" @share="sharing.share($event)" />
      </div>
    </div>

    <div v-if="sharing.notice.value !== null" :class="LIST_NOTICES_CLASS">
      <ShareNotices :notice="sharing.notice.value" :link="sharing.link.value" @close="sharing.close()" />
    </div>

    <ConfirmDialog
      :open="confirming"
      :title="t('history.confirmTitle')"
      :message="t('history.confirmMessage')"
      :cancel-label="t('action.cancel')"
      :confirm-label="t('list.clearAll')"
      @confirm="clearAll"
      @cancel="confirming = false"
    />
  </div>
</template>
