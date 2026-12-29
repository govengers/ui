<script setup lang="ts" generic="Row extends object">
// What stands in one row of a Table. A component of its own, so that a tick, an arrow key or a push draws
// again only the rows it changes: what a slot reads is followed row by row. The <tr> itself belongs to
// TableRows, because Vue draws every component again that it slides.
import { computed, onUpdated } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Checkbox from '../Checkbox/Checkbox.vue'
import Icon from '../Icon/Icon.vue'
import { isDay, textOf, valueOf, type PhoneRole, type TableColumn } from './table'

const props = defineProps<{
  row: Row
  /** What names it: in its box, its button and its link. */
  name: string
  columns: readonly TableColumn[]
  roles: Record<string, PhoneRole>
  /** The key of the column that names the rows. */
  title: string | undefined
  /** The name of the row it is inside of. */
  within: string | undefined
  opens: boolean
  open: boolean
  ticked: boolean
  /** The first column has a box; the next one a button for rows that open; the last one a menu. */
  selectable: boolean
  /** This one can be ticked. */
  takes: boolean
  opener: boolean
  acts: boolean
  /** What the `tile` slot draws stands on top. */
  tiles: boolean
  /** The button that opens it is what of it takes the focus. */
  stops: boolean
  to: RouteLocationRaw | undefined
  /** Another number when the application hands in other slots. */
  drawing: number
}>()
const emit = defineEmits<{ tick: [range: boolean]; unfold: []; drawn: [] }>()
const slots = defineSlots<{
  [cell: `cell-${string}`]: (props: { row: Row; value: unknown }) => unknown
  actions?: (props: { row: Row }) => unknown
  tile?: (props: { row: Row }) => unknown
}>()
const { t } = useI18n()
onUpdated(() => emit('drawn'))

/** Rows inside a row have none: they go with it. */
const box = computed(() => props.within === undefined && props.takes)
const long = (text: string): true | undefined => text.length > 16 || undefined
/** Shift was held when the box was pressed: its change event does not say so. */
let shift = false
function note(event: MouseEvent): void {
  shift = event.shiftKey
}
const tick = (): void => { if (box.value) emit('tick', shift) }
</script>

<template>
  <td v-if="selectable" class="ui-table__select" role="cell" @click.capture="note" @click.self="tick">
    <Checkbox v-if="box" class="ui-table__check" :model-value="ticked" :label="t('ui.selectRow', { row: name })" hide-label @update:model-value="tick" />
  </td>
  <td v-if="opener" class="ui-table__opener" role="cell">
    <button v-if="opens" type="button" class="ui-table__open" :data-stop="stops ? '' : undefined" :aria-expanded="open" :aria-label="t('ui.tableDetailsOf', { row: name })" @click="emit('unfold')"><Icon name="chevron-right" size="sm" class="ui-table__chevron" /></button>
  </td>
  <td v-if="tiles" class="ui-table__tile" role="cell"><slot name="tile" :row="row" /></td>
  <component :is="column.key === title ? 'th' : 'td'" v-for="(column, index) in columns" :key="column.key" class="ui-table__cell" :role="column.key === title ? 'rowheader' : 'cell'" :scope="column.key === title ? 'row' : undefined"
    :data-first="index === 0 || undefined" :data-label="column.label" :data-unit="column.unit" :data-align="column.align" :data-day="isDay(column)" :data-figures="column.figures || undefined" :data-phone="roles[column.key]" :data-edit="column.edit || undefined" :data-wrap="column.wrap || undefined">
    <RouterLink v-if="column.key === title && to" :to="to" class="ui-table__link" data-stop>
      <slot :name="`cell-${column.key}`" :row="row" :value="valueOf(row, column.key)"><span class="ui-table__text" :data-long="long(name)">{{ textOf(valueOf(row, column.key)) || name }}</span></slot>
    </RouterLink>
    <slot v-else :name="`cell-${column.key}`" :row="row" :value="valueOf(row, column.key)">
      <span v-if="textOf(valueOf(row, column.key))" class="ui-table__text" :data-long="long(textOf(valueOf(row, column.key)))">{{ textOf(valueOf(row, column.key)) }}</span>
    </slot>
    <span v-if="within && column.key === title" class="ui-visually-hidden">{{ `, ${t('ui.tableWithin', { row: within })}` }}</span>
  </component>
  <td v-if="acts" class="ui-table__actions" role="cell"><slot v-if="slots.actions" name="actions" :row="row" /></td>
</template>

<!-- The same two as TableRows: heads of groups and sums are made of the same cells. -->
<style scoped src="./rows.css"></style>
<style scoped src="./rows.phone.css"></style>
<style scoped src="./tiles.css"></style>
