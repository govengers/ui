<script setup lang="ts">
// What can be done with the ticked rows. It lies over the toolbar of a Table, or over its head where there
// is none, so the rows stay where they are under the pointer.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import type { Ticked } from './useSelection'

const props = defineProps<{
  count: number
  ticked: Ticked
  /** Offers the rows that are not here as well; undefined: there are none. */
  matching?: number | undefined
  allMatching: boolean
}>()
const emit = defineEmits<{ all: []; matching: []; clear: [] }>()
defineSlots<{ default?: () => unknown; words?: () => unknown }>()
const { t, locale } = useI18n()

const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
const words = computed(() => (props.allMatching ? t('ui.selectedAll', { n: number(props.matching ?? props.count) }) : t('ui.selectedCount', { n: number(props.count) })))
</script>

<template>
  <div class="ui-selection-bar" role="group" :aria-label="t('ui.selection')">
    <div class="ui-selection-bar__lead">
      <Checkbox class="ui-selection-bar__check" :model-value="ticked === 'all'" :indeterminate="ticked === 'some'" :label="t('ui.selectAll')" hide-label @update:model-value="emit('all')" />
      <span class="ui-selection-bar__words" aria-live="polite"><slot name="words">{{ words }}</slot></span>
      <Button v-if="matching !== undefined && !allMatching" variant="ghost" size="sm" @click="emit('matching')">{{ t('ui.selectMatching', { n: number(matching) }) }}</Button>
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
.ui-selection-bar__actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); padding-inline: var(--ui-space-2); }

/* Narrow: what is ticked stands where the order stood, and what can be done with it at the lower edge of
   the screen, under the thumb. Both stick to the whole table, so the boxes around them are none. */
@container (max-width: 34rem) {
  .ui-selection-bar { display: contents; }
  .ui-selection-bar__lead { position: sticky; top: var(--_top); z-index: calc(var(--ui-z-sticky) + 1); min-height: var(--ui-touch-min); margin-block-start: calc(-1 * var(--ui-touch-min)); background: var(--ui-selected); border-radius: var(--ui-radius-control); box-shadow: 0 var(--ui-border-width) var(--ui-border); }
  .ui-selection-bar__clear { margin-inline: auto var(--ui-space-2); }
  .ui-selection-bar__actions { position: sticky; bottom: calc(var(--_bottom) + var(--ui-space-2)); z-index: calc(var(--ui-z-sticky) + 1); order: 1; gap: var(--ui-space-2); margin-block-start: var(--ui-space-2); padding: var(--ui-space-2); background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); box-shadow: var(--ui-shadow-md); color: var(--ui-ink); }
  .ui-selection-bar__actions > :deep(.ui-button) { flex: 1 1 auto; }
}
</style>
