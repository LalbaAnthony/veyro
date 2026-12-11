<script setup lang="ts">
import type { SwitchInputProps } from '../../types/ui';

// The on/off switch of DESIGN.md, on the cover: a 44 × 24 px rectangle with 2 px corners and a square
// knob, never a pill. Off: outline and knob in secondary ink; on: an ink fill and a knob in the cover
// color. A native checkbox with the switch role, so that a wrapping label toggles it.
defineProps<SwitchInputProps>();
const emit = defineEmits<{ change: [checked: boolean] }>();

function onChange(event: Event): void {
  if (event.target instanceof HTMLInputElement) {
    emit('change', event.target.checked);
  }
}
</script>

<template>
  <span class="relative inline-flex h-6 w-11 shrink-0">
    <input
      type="checkbox"
      role="switch"
      :checked="checked"
      :aria-labelledby="labelledby"
      :aria-describedby="describedby"
      class="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-sm border-[1.5px] border-ink-muted transition-colors duration-150 ease-standard checked:border-ink checked:bg-ink dark:border-ink-muted-dark dark:checked:border-ink-dark dark:checked:bg-ink-dark"
      @change="onChange"
    >
    <span
      aria-hidden="true"
      class="pointer-events-none absolute top-1 left-1 size-4 rounded-[1px] bg-ink-muted transition-transform duration-150 ease-standard peer-checked:translate-x-5 peer-checked:bg-cover motion-reduce:transition-none dark:bg-ink-muted-dark dark:peer-checked:bg-cover-dark"
    />
  </span>
</template>
