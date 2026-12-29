<script setup lang="ts">
// FilterChip: one thing that narrows the list, "Status is active or on hold". A press on the words
// changes it, the cross takes it away; the keyboard goes on to the next chip.
import { nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../Icon/Icon.vue'
import { useFilterBar } from './bar'

defineProps<{
  name: string
  /** The rest of the sentence: "is active or on hold". */
  words: string
  /** All of it, where the words are shortened. */
  title?: string | undefined
}>()
const emit = defineEmits<{ open: []; remove: [] }>()

const { t } = useI18n()
const bar = useFilterBar()

function remove(event: MouseEvent): void {
  const chip = (event.currentTarget as HTMLElement).parentElement!
  const beside = [chip.nextElementSibling, chip.previousElementSibling].find((each) => each?.classList.contains('ui-filter-chip'))
  const next = beside?.querySelector<HTMLElement>('.ui-filter-chip__remove')
  if (next) next.focus({ preventScroll: true })
  else bar?.focus()
  emit('remove')
  // The fourth one of a narrow bar is not to be seen before this one is gone.
  if (next && document.activeElement !== next) void nextTick(() => next.focus({ preventScroll: true }))
}
</script>

<template>
  <span class="ui-filter-chip">
    <button type="button" class="ui-filter-chip__open" :title="title" @click="emit('open')"><span class="ui-filter-chip__name">{{ name }}</span> {{ words }}</button>
    <button type="button" class="ui-filter-chip__remove" :aria-label="`${t('ui.remove')}: ${name} ${words}`" @click="remove"><Icon name="x" size="sm" /></button>
  </span>
</template>

<style scoped>
.ui-filter-chip {
  display: inline-flex;
  align-items: stretch;
  min-width: 0;
  max-width: 24rem;
  min-height: var(--ui-control-h-sm);
  background: var(--ui-surface);
  color: var(--ui-ink);
  border: var(--ui-border-width) solid var(--ui-border);
  border-radius: var(--ui-radius-control);
  font-size: var(--ui-text-sm);
}
.ui-filter-chip__open, .ui-filter-chip__remove { background: none; border: 0; color: inherit; }
.ui-filter-chip__open {
  min-width: 0;
  overflow: hidden;
  padding: 0 var(--ui-space-1) 0 var(--ui-space-2);
  border-start-start-radius: inherit;
  border-end-start-radius: inherit;
  text-align: start;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ui-filter-chip__name { color: var(--ui-muted); }
.ui-filter-chip__remove { display: grid; flex: none; place-items: center; min-width: var(--ui-control-h-sm); padding: 0; border-start-end-radius: inherit; border-end-end-radius: inherit; color: var(--ui-muted); }
@media (hover: hover) {
  .ui-filter-chip__open:hover, .ui-filter-chip__remove:hover { background: var(--ui-surface-2); color: var(--ui-ink); }
}
/* A finger's 44 px run over the chip's own line, so the chip stays as high as the buttons beside it. */
@media (pointer: coarse) {
  .ui-filter-chip__open, .ui-filter-chip__remove { margin-block: calc(var(--ui-border-width) * -1); }
}
.ui-filter-chip__open:focus-visible, .ui-filter-chip__remove:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
@media print { .ui-filter-chip { padding-inline-end: var(--ui-space-1); } .ui-filter-chip__remove { display: none; } }
</style>
