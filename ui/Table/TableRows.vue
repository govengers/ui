<script setup lang="ts" generic="Row extends object">
// What stands between the head of a Table and its end: the lines of lines.ts, the sums at the foot, and
// what is there instead of rows while they load, when there are none and when they could not be read.
import { computed, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import type { Line } from './lines'
import { isOwn } from '../changed'
import { arrivals, follows } from './moves'
import { phoneRoles, textOf, valueOf, type TableColumn, type TableGroup, type TableKey } from './table'
import { tickBox, useRowActs } from './useRowActs'
import { useRowFocus } from './useRowFocus'
import type { useSelection } from '../selection'

const props = defineProps<{
  columns: readonly TableColumn[]
  sortedBy: string | undefined
  rows: Row[]
  lines: readonly Line<Row>[]
  keyOf: (row: Row) => TableKey
  selection: ReturnType<typeof useSelection>
  selectable: boolean
  /** A column of buttons that open a row. */
  opens: boolean
  /** A last column for the menu of a row. */
  acts: boolean
  oneStop: boolean
  noTotal: boolean
  loading: boolean
  loadingRows: number
  error: string | undefined
  onRetry: (() => void) | undefined
  onRowClick: ((row: Row) => void) | undefined
  rowTo: ((row: Row) => RouteLocationRaw | undefined) | undefined
  rowAttrs: ((row: Row) => Record<string, unknown>) | undefined
}>()
const folded = defineModel<TableKey[]>('folded', { required: true })
const opened = defineModel<TableKey[]>('opened', { required: true })
const current = defineModel<TableKey | null | undefined>('current')
const slots = defineSlots<{
  [cell: `cell-${string}`]: (props: { row: Row; value: unknown }) => unknown
  [total: `total-${string}`]: (props: { rows: Row[]; group: TableGroup | undefined }) => unknown
  actions?: (props: { row: Row }) => unknown
  detail?: (props: { row: Row }) => unknown
  group?: (props: { group: TableGroup; rows: Row[] }) => unknown
  'group-actions'?: (props: { group: TableGroup; rows: Row[] }) => unknown
  empty?: () => unknown
}>()
const { t, locale } = useI18n()

const roles = computed(() => phoneRoles(props.columns, props.sortedBy))
/** The column that names a row: the title of a narrow row, the first one unless a column says otherwise. */
const title = computed(() => props.columns.find((column) => roles.value[column.key] === 'title')?.key)
const nameOf = (row: Row): string => (title.value === undefined ? '' : textOf(valueOf(row, title.value))) || String(props.keyOf(row))
const linkOf = (row: Row): RouteLocationRaw | undefined => props.rowTo?.(row)
const hasSum = (column: TableColumn): boolean => slots[`total-${column.key}`] !== undefined
/** The name of a group and the word Total reach up to the first sum. What the first column says instead of the word is none. */
const before = computed(() => {
  const first = props.columns.findIndex((column, index) => index > 0 && hasSum(column))
  return first < 0 ? props.columns.length : Math.max(1, first)
})
const span = computed(() => props.columns.length + [props.selectable, props.opens, props.acts].filter(Boolean).length)

const list = useTemplateRef<{ $el: HTMLElement }>('list')
const pressable = computed(() => props.onRowClick !== undefined || props.rowTo !== undefined || current.value !== undefined)
const focus = useRowFocus(computed(() => list.value?.$el ?? null), {
  lines: () => props.lines.map((line) => line.id),
  oneStop: () => props.oneStop || current.value !== undefined,
  home: () => (current.value == null ? undefined : `row:${current.value}`),
})
const { hold, press, onKey, unfold } = useRowActs<Row>({
  lines: () => props.lines, focus, current,
  selection: () => (props.selectable ? props.selection : undefined),
  all: () => { if (props.selection.tickedOf(props.rows.map(props.keyOf)) !== 'all') props.selection.toggleAll(props.rows.map(props.keyOf)) },
  open: () => props.onRowClick,
}, folded, opened)

/** Shift was held when the box was pressed: its change event does not say so. */
let shift = false
function note(event: MouseEvent): void {
  shift = event.shiftKey
}
const tick = (key: TableKey): void => props.selection[shift ? 'extend' : 'toggle'](key)

/** For the moment when the bar over the rows leaves with the focus: the row that was ticked last, or what has its place then. */
function placeOfLast(): () => void {
  const key = String(props.selection.last())
  const at = focus.rows().findIndex((line) => line.dataset['key'] === key)
  return () => {
    const rows = focus.rows().filter((line) => line.querySelector(tickBox))
    const row = rows.find((line) => line.dataset['key'] === key) ?? rows[Math.min(Math.max(0, at), rows.length - 1)]
    row?.querySelector<HTMLElement>(tickBox)?.focus({ preventScroll: true })
  }
}
defineExpose({ placeOfLast })

// Rows slide and a new one fades in (D118) on the change of a list that stays the same one; other
// columns change the heights of the rows. A change that starts above the screen swaps at once: the
// browser holds the row being read by scrolling along, and rows in motion make WebKit give that up.
const moves = ref(false)
watch([() => props.lines.map((line) => line.id), () => props.columns.length], ([now, count], [was, had]) => {
  const first = focus.rows()[was.findIndex((id, index) => id !== now[index])]
  moves.value = count === had && follows(was, now) && (!first || first.getBoundingClientRect().bottom >= 0)
  const own = isOwn() ? arrivals(was, now) : []
  if (own.length === 0) return
  arrived.value = new Set(own)
  clearTimeout(timer)
  timer = setTimeout(() => (arrived.value = new Set()), 1500)
})
/** What the person's own act brought, tinted for a moment. */
const arrived = ref<ReadonlySet<TableKey>>(new Set())
let timer: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(timer))
</script>

<template>
  <tbody v-if="lines.length === 0" role="rowgroup" :aria-hidden="loading && !error ? 'true' : undefined">
    <template v-if="loading && !error">
      <tr v-for="line in loadingRows" :key="line" class="ui-table__waiting" role="row">
        <td v-if="selectable" class="ui-table__select" role="cell" />
        <td v-if="opens" class="ui-table__opener" role="cell" />
        <td v-for="(column, index) in columns" :key="column.key" class="ui-table__cell" role="cell" :data-first="index === 0 || undefined" :data-phone="roles[column.key]" :data-align="column.align"><Skeleton class="ui-table__bone" /></td>
        <td v-if="acts" class="ui-table__actions" role="cell" />
      </tr>
    </template>
    <tr v-else class="ui-table__none" role="row">
      <td :colspan="span" role="cell">
        <div v-if="error" class="ui-table__failed" role="alert"><p><Icon name="circle-exclamation-point" size="sm" />{{ error }}</p><Button v-if="onRetry" :loading="loading" @click="onRetry()">{{ t('ui.retry') }}</Button></div>
        <slot v-else name="empty"><p>{{ t('ui.noResults') }}</p></slot>
      </td>
    </tr>
  </tbody>

  <TransitionGroup v-else ref="list" tag="tbody" class="ui-table__rows" :name="moves ? 'ui-list' : 'ui-still'" :css="moves" role="rowgroup" :data-moves="moves || undefined" :data-pressable="pressable || undefined" :data-selectable="selectable || undefined"
    @leave="(_row, done) => done()" @mousedown="hold" @click="press" @keydown="onKey" @focusin="focus.enter">
    <template v-for="line in lines" :key="line.id">
      <tr v-if="line.kind === 'group'" class="ui-table__group" role="row" :data-line="line.id" :data-group="line.group.key" :data-open="line.open || undefined">
        <td v-if="selectable" class="ui-table__select" role="cell">
          <Checkbox v-if="line.rows.length > 0" class="ui-table__check" :model-value="selection.tickedOf(line.rows.map(keyOf)) === 'all'" :indeterminate="selection.tickedOf(line.rows.map(keyOf)) === 'some'"
            :label="t('ui.selectRow', { row: line.group.label })" hide-label @update:model-value="selection.toggleAll(line.rows.map(keyOf))" />
        </td>
        <th :colspan="before + (opens ? 1 : 0)" class="ui-table__name" role="rowheader" scope="colgroup">
          <button type="button" class="ui-table__fold" data-stop :aria-expanded="line.open" @click="unfold(line)">
            <span class="ui-table__label"><slot name="group" :group="line.group" :rows="line.rows">{{ line.group.label || t('ui.tableNoGroup') }}</slot></span>
            <span class="ui-table__count">{{ ` ${new Intl.NumberFormat(locale).format(line.count)}` }}</span>
            <Icon name="chevron-right" size="sm" class="ui-table__chevron" />
          </button>
        </th>
        <td v-for="column in columns.slice(before)" :key="column.key" class="ui-table__cell" role="cell" :data-align="column.align" :data-phone="roles[column.key]" :data-label="column.label">
          <slot v-if="hasSum(column)" :name="`total-${column.key}`" :rows="line.rows" :group="line.group" />
        </td>
        <td v-if="acts" class="ui-table__actions" role="cell"><slot name="group-actions" :group="line.group" :rows="line.rows" /></td>
      </tr>

      <tr v-else-if="line.kind === 'row'" v-bind="rowAttrs?.(line.row)" :class="['ui-table__row', { 'ui-changed': arrived.has(line.id) }]" role="row" :data-line="line.id" :data-key="line.key" :data-even="line.nth % 2 === 1 || undefined" :data-open="line.open || undefined"
        :style="{ '--_level': line.level || undefined }" :data-state="selection.chosen.value.has(line.key) ? 'selected' : undefined" :aria-current="current === line.key || undefined" :tabindex="pressable && !linkOf(line.row) ? 0 : undefined" :data-plain="(rowTo && !onRowClick && current === undefined && !linkOf(line.row)) || undefined">
        <td v-if="selectable" class="ui-table__select" role="cell" @click.capture="note">
          <Checkbox v-if="line.level === 0" class="ui-table__check" :model-value="selection.chosen.value.has(line.key)" :label="t('ui.selectRow', { row: nameOf(line.row) })" hide-label @update:model-value="tick(line.key)" />
        </td>
        <td v-if="opens" class="ui-table__opener" role="cell">
          <button v-if="line.opens" type="button" class="ui-table__open" :data-stop="pressable ? undefined : ''" :aria-expanded="line.open" :aria-label="t('ui.tableDetailsOf', { row: nameOf(line.row) })" @click="unfold(line)"><Icon name="chevron-right" size="sm" class="ui-table__chevron" /></button>
        </td>
        <component :is="column.key === title ? 'th' : 'td'" v-for="(column, index) in columns" :key="column.key" class="ui-table__cell" :role="column.key === title ? 'rowheader' : 'cell'" :scope="column.key === title ? 'row' : undefined"
          :data-first="index === 0 || undefined" :data-label="column.label" :data-align="column.align" :data-figures="column.figures || undefined" :data-phone="roles[column.key]" :data-edit="column.edit || undefined" :data-wrap="column.wrap || undefined">
          <RouterLink v-if="column.key === title && linkOf(line.row)" :to="linkOf(line.row)!" class="ui-table__link" data-stop>
            <slot :name="`cell-${column.key}`" :row="line.row" :value="valueOf(line.row, column.key)"><span class="ui-table__text" :data-long="nameOf(line.row).length > 16 || undefined">{{ nameOf(line.row) }}</span></slot>
          </RouterLink>
          <slot v-else :name="`cell-${column.key}`" :row="line.row" :value="valueOf(line.row, column.key)">
            <span v-if="textOf(valueOf(line.row, column.key))" class="ui-table__text" :data-long="textOf(valueOf(line.row, column.key)).length > 16 || undefined">{{ textOf(valueOf(line.row, column.key)) }}</span>
          </slot>
        </component>
        <td v-if="acts" class="ui-table__actions" role="cell"><slot name="actions" :row="line.row" /></td>
      </tr>

      <tr v-else class="ui-table__inside" role="row">
        <td :colspan="span" role="cell"><slot v-if="line.kind === 'detail'" name="detail" :row="line.row" /><Skeleton v-else width="12rem" /></td>
      </tr>
    </template>
  </TransitionGroup>

  <tfoot v-if="rows.length > 0 && !noTotal && columns.some(hasSum)" class="ui-table__foot" role="rowgroup">
    <tr role="row">
      <td v-if="selectable" class="ui-table__select" role="cell" />
      <td v-if="opens" class="ui-table__opener" role="cell" />
      <th :colspan="before" class="ui-table__name" role="rowheader" scope="row"><slot v-if="hasSum(columns[0]!)" :name="`total-${columns[0]!.key}`" :rows="rows" :group="undefined" /><template v-else>{{ t('ui.tableTotal') }}</template></th>
      <td v-for="column in columns.slice(before)" :key="column.key" class="ui-table__cell" role="cell" :data-align="column.align" :data-phone="roles[column.key]" :data-label="column.label">
        <slot v-if="hasSum(column)" :name="`total-${column.key}`" :rows="rows" :group="undefined" />
      </td>
      <td v-if="acts" class="ui-table__actions" role="cell" />
    </tr>
  </tfoot>
</template>

<style scoped src="./rows.css"></style>
<style scoped src="./rows.phone.css"></style>
