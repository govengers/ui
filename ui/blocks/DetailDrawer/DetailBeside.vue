<script setup lang="ts">
// DetailBeside: how DetailDrawer looks where there is room beside the list. It stands there as a part of the
// page: nothing is covered and the focus stays where it is, so that the arrow keys go on through the
// rows. It keeps its place while the list scrolls, and scrolls for itself.
import DialogFrame from '../../Dialog/DialogFrame.vue'

defineProps<{ id: string; title: string }>()
const emit = defineEmits<{ close: [] }>()
defineSlots<{ default?: () => unknown; header?: () => unknown; actions?: () => unknown }>()
</script>

<template>
  <aside class="ui-detail-beside" :aria-labelledby="`${id}-title`">
    <DialogFrame :id="id" :asking="false" :title="title" :typed="{}" @close="emit('close')">
      <template #header><slot name="header" /></template>
      <template #default><slot /></template>
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
    </DialogFrame>
  </aside>
</template>

<style scoped>
.ui-detail-beside {
  /* One gap below the bar of the shell and above the bar of the phone, wherever the page has scrolled to. */
  --_top: calc(var(--ui-sticky-top) + var(--ui-pagebar, 0px) + var(--ui-space-4));
  position: sticky;
  inset-block-start: var(--_top);
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-height: calc(100dvh - var(--_top) - var(--ui-sticky-bottom) - var(--ui-space-4));
  overflow: hidden;
  border: var(--ui-border-width) solid var(--ui-card-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-card-ground);
  box-shadow: var(--ui-card-shadow);
  transition: opacity var(--ui-duration) var(--ui-ease-out), translate var(--ui-duration) var(--ui-ease-out);
}
.ui-detail-beside-enter-from { opacity: 0; translate: var(--ui-travel-lg) 0; }
[dir="rtl"] .ui-detail-beside-enter-from { translate: calc(-1 * var(--ui-travel-lg)) 0; }
.ui-detail-beside-leave-active { transition-duration: var(--ui-duration-fast); }
.ui-detail-beside-leave-to { opacity: 0; }
/* A short window: the whole page scrolls, not a slit in it. */
@media (max-height: 30rem) { .ui-detail-beside { position: static; max-height: none; } }
@media print { .ui-detail-beside { position: static; max-height: none; box-shadow: none; } }
</style>
