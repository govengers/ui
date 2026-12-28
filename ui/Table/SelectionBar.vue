<script setup lang="ts">
// What can be done with the ticked rows. It lies over the toolbar of a Table, or over its head where there
// is none, so the rows stay where they are under the pointer.
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import type { Ticked } from '../selection'

defineProps<{
  words: string
  ticked: Ticked
  /** How many rows are here. */
  here: number
  /** How many match altogether, to offer the rows that are not here as well; undefined: there are none, or they are chosen. */
  matching?: number | undefined
  /** Over the toolbar the box of the head is still in sight, so the bar has words for it: one step further each time. */
  over: 'toolbar' | 'head'
  /** Narrow rows have no line for the order it could lie on: it lies on the last line of the toolbar. */
  alone?: boolean | undefined
}>()
const emit = defineEmits<{ all: []; matching: []; clear: [] }>()
defineSlots<{ default?: () => unknown; words?: () => unknown }>()
const { t, locale } = useI18n()
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
</script>

<template>
  <div class="ui-selection-bar" role="group" :aria-label="t('ui.selection')" :data-over="over" :data-alone="alone || undefined">
    <div class="ui-selection-bar__lead">
      <Checkbox class="ui-selection-bar__check" :model-value="ticked === 'all'" :indeterminate="ticked === 'some'" :label="t('ui.selectAll')" hide-label @update:model-value="emit('all')" />
      <span class="ui-selection-bar__words"><slot name="words">{{ words }}</slot></span>
      <Button v-if="matching !== undefined" class="ui-selection-bar__more" variant="ghost" size="sm" @click="emit('matching')">{{ t('ui.selectMatching', { n: number(matching) }) }}</Button>
      <Button v-else-if="over === 'toolbar' && ticked !== 'all' && here > 0" class="ui-selection-bar__here" variant="ghost" size="sm" @click="emit('all')">{{ t('ui.selectMatching', { n: number(here) }) }}</Button>
      <Button class="ui-selection-bar__clear" variant="ghost" size="sm" @click="emit('clear')">{{ t('ui.clear') }}</Button>
    </div>
    <div v-if="$slots.default" class="ui-selection-bar__actions"><slot /></div>
  </div>
</template>

<style scoped>
.ui-selection-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; background: var(--ui-selected); color: var(--ui-on-selected); font-size: var(--ui-text-sm); }
/* Ticked rows that pass under it have the same ground. */
.ui-selection-bar { box-shadow: 0 var(--ui-border-width) var(--ui-border); }
.ui-selection-bar__lead { display: flex; align-items: center; gap: var(--ui-space-2); padding-inline-start: calc(var(--ui-table-inset) - var(--ui-space-3)); }
/* The box stands exactly where the box of the head stands under it. */
.ui-selection-bar .ui-selection-bar__check { justify-content: center; width: var(--ui-touch-min); min-height: var(--ui-table-row-min); margin-inline: 0 calc(-1 * var(--ui-space-2)); padding-block: calc((var(--ui-table-row-min) - 1lh) / 2); }
.ui-selection-bar__words { padding-inline: var(--ui-space-1); font-weight: var(--ui-weight-medium); white-space: nowrap; }
@container (min-width: 34.01rem) {
  .ui-selection-bar[data-over="toolbar"] .ui-selection-bar__check { display: none; }
  .ui-selection-bar[data-over="toolbar"] > .ui-selection-bar__lead { padding-inline-start: calc(var(--ui-table-inset) - var(--ui-space-1)); }
}
.ui-selection-bar__actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); padding-inline: var(--ui-space-2) max(var(--ui-space-2), calc(var(--ui-table-inset) - var(--ui-space-1))); }

/* Narrow: what is ticked stands where the order stood, and what can be done with it at the lower edge of
   the screen, under the thumb. Both stick to the whole table, so the boxes around them are none. */
@container (max-width: 34rem) {
  .ui-selection-bar { display: contents; }
  .ui-selection-bar__lead { position: sticky; top: var(--_top); z-index: calc(var(--ui-z-sticky) + 1); min-height: var(--ui-touch-min); margin-block-start: calc(-1 * var(--ui-touch-min)); background: var(--ui-selected); border-radius: var(--ui-radius-control); box-shadow: 0 var(--ui-border-width) var(--ui-border); }
  .ui-selection-bar[data-alone] > .ui-selection-bar__lead { margin-block: calc(-1 * (var(--ui-touch-min) + var(--ui-space-3))) var(--ui-space-3); }
  .ui-selection-bar__here { display: none; }
  .ui-selection-bar__words { flex: 1; white-space: normal; }
  .ui-selection-bar__clear { margin-inline-end: var(--ui-space-2); }
  .ui-selection-bar__actions { position: sticky; bottom: calc(var(--_bottom) + var(--ui-space-2)); z-index: calc(var(--ui-z-sticky) + 1); order: 1; gap: var(--ui-space-2); margin-block-start: var(--ui-space-2); padding: var(--ui-space-2); background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); box-shadow: var(--ui-shadow-md); color: var(--ui-ink); }
  .ui-selection-bar__actions > :deep(.ui-button) { flex: 1 1 auto; }
}
</style>
