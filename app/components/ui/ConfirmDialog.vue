<script setup lang="ts">
import { useId, useTemplateRef, watch } from 'vue';
import type { ConfirmDialogProps } from '../../types/ui';

// The confirmation of Clear all (HIST-04, FAV-03; brief of the list pages): a modal dialog on the
// near-black, centered at every width, with the page dimmed behind it. Cancel takes the focus on
// opening, so that Enter never confirms by mistake; Escape, the back gesture of Android and a tap
// outside cancel. The native <dialog> traps the focus and gives it back to the button that opened it.
const props = defineProps<ConfirmDialogProps>();
const emit = defineEmits<{ confirm: []; cancel: [] }>();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const titleId = useId();
const messageId = useId();
const CONFIRM = 'confirm';

watch(
  () => props.open,
  (open) => {
    const element = dialog.value;
    if (element === null) {
      return;
    }
    if (open && !element.open) {
      // The value of the button that closes the form; anything else cancels.
      element.returnValue = '';
      element.showModal();
    } else if (!open && element.open) {
      element.close();
    }
  },
);

function onClose(): void {
  if (dialog.value?.returnValue === CONFIRM) {
    emit('confirm');
  } else {
    emit('cancel');
  }
}

// A click on the dialog element itself is a click on its backdrop: the content fills the element.
function closeOnBackdrop(event: MouseEvent): void {
  const element = dialog.value;
  if (element !== null && event.target === element) {
    element.close();
  }
}

const BUTTON_CLASS = 'h-11 shrink-0 rounded-sm px-4 text-meta font-semibold transition-colors duration-150 ease-standard';
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    :aria-describedby="messageId"
    class="m-auto w-[calc(100%_-_32px)] max-w-100 rounded-sm border border-shell-line bg-shell p-0 text-shell-ink shadow-panel backdrop:bg-shell/60"
    @close="onClose"
    @click="closeOnBackdrop"
  >
    <form method="dialog" class="flex flex-col p-6">
      <h2 :id="titleId" class="text-list-title">{{ title }}</h2>
      <p :id="messageId" class="mt-2 text-meta text-shell-ink-muted">{{ message }}</p>
      <div class="mt-6 flex flex-wrap justify-end gap-2">
        <button type="submit" value="cancel" autofocus :class="BUTTON_CLASS" class="border border-shell-line text-shell-ink hover:border-shell-ink-muted">
          {{ cancelLabel }}
        </button>
        <button :value="CONFIRM" type="submit" :class="BUTTON_CLASS" class="bg-danger-dark text-shell hover:bg-danger-dark/85">
          {{ confirmLabel }}
        </button>
      </div>
    </form>
  </dialog>
</template>
