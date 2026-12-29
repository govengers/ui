<script setup lang="ts">
// DetailBeside: how DetailDrawer looks where there is room beside the list. It stands there as a part of the
// page: nothing is covered and the focus stays where it is, so that the arrow keys go on through the
// rows. It keeps its place while the list scrolls, and scrolls for itself. The other look is a Sheet, with the
// same model, slots and events.
import { nextTick, ref, useId, watch } from 'vue'
import DialogFrame from '../../Dialog/DialogFrame.vue'
import { rememberFocus } from '../../focus'

defineProps<{ title: string }>()
const open = defineModel<boolean>({ required: true })
/** It closed; true: with the focus in it. */
const emit = defineEmits<{ close: [held: boolean]; /** It is out of the page, and its room free. */ gone: [] }>()
defineSlots<{ default?: () => unknown; header?: () => unknown; actions?: () => unknown }>()

const id = useId()
const panel = ref<HTMLElement | null>(null)
/** The way back to what had the focus when it opened. */
let back = (): void => undefined
watch(open, async (now, before) => {
  if (now) return void (back = rememberFocus())
  // Closed from the start.
  if (before === undefined) return
  const held = panel.value?.contains(document.activeElement) ?? false
  // On its way out it would still hold the focus.
  if (held) (document.activeElement as HTMLElement).blur()
  await nextTick()
  if (held) back()
  emit('close', held)
}, { immediate: true })
</script>

<template>
  <Transition name="ui-detail-beside" @after-leave="emit('gone')">
    <aside v-if="open" ref="panel" class="ui-detail-beside" :aria-label="title">
      <DialogFrame :id="id" :asking="false" :title="title" :typed="{}" @close="open = false">
        <template #header><slot name="header" /></template>
        <template #default><slot /></template>
        <template v-if="$slots.actions" #actions><slot name="actions" /></template>
      </DialogFrame>
    </aside>
  </Transition>
</template>

<style scoped>
.ui-detail-beside {
  /* A part of the page and nothing that was opened over it: its head has no band. */
  --ui-modal-head: transparent;
  --ui-modal-head-scheme: initial;
  /* One gap below the bar of the shell and above the bar of the phone, wherever the page has scrolled to. */
  --_top: calc(var(--ui-sticky-top) + var(--ui-space-4));
  position: sticky;
  inset-block-start: var(--_top);
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-height: calc(100dvh - var(--_top) - var(--ui-sticky-bottom) - var(--ui-space-4));
  /* Not `hidden`, which would keep its foot from standing at the edge of the window. */
  overflow: clip;
  border: var(--ui-border-width) solid var(--ui-card-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-card-ground);
  box-shadow: var(--ui-card-shadow);
  transition: opacity var(--ui-duration) var(--ui-ease-out), translate var(--ui-duration) var(--ui-ease-out);
}
/* Until the page has scrolled the panel begins below the header and ends below the window. What can be done
   with the record is in sight all the same, over the record, whose text ends at a line. */
.ui-detail-beside :deep(.ui-dialog__foot) { position: sticky; inset-block-end: var(--ui-sticky-bottom); border-block-start: var(--ui-border-width) solid var(--ui-divider); background: var(--ui-card-ground); }
.ui-detail-beside-enter-from { opacity: 0; translate: var(--ui-travel-lg) 0; }
[dir="rtl"] .ui-detail-beside-enter-from { translate: calc(-1 * var(--ui-travel-lg)) 0; }
.ui-detail-beside-leave-active { transition-duration: var(--ui-duration-fast); pointer-events: none; }
.ui-detail-beside-leave-to { opacity: 0; }
/* A short window: the whole page scrolls, not a slit in it. */
@media (max-height: 30rem) { .ui-detail-beside { position: static; max-height: none; } }
@media print { .ui-detail-beside { position: static; max-height: none; box-shadow: none; } }
</style>
