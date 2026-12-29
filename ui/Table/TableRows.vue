<script setup lang="ts" generic="Row extends object">
// What stands between the head of a Table and its end: the lines of lines.ts, the sums at the foot, and
// what is there instead of rows while they load, when there are none and when they could not be read.
import { computed, h, nextTick, onScopeDispose, ref, TransitionGroup, useTemplateRef, watch, type Component, type VNode } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { idOf, type GroupLine, type Line, type RowLine } from './lines'
import { isOwn } from '../changed'
import { arrivals, follows, limit, stays } from './moves'
import { roomOf } from '../rows'
import { tempoOf } from '../tempo'
import { isDay, phoneRoles, textOf, valueOf, type PhoneRole, type TableColumn, type TableGroup, type TableKey } from './table'
import TableCells from './TableCells.vue'
import { useRowActs } from './useRowActs'
import { tickBox, useRowFocus } from './useRowFocus'
import type { Ticked, useSelection } from '../selection'

const props = defineProps<{
  columns: readonly TableColumn[]
  sortedBy: string | undefined
  rows: Row[]
  lines: readonly Line<Row>[]
  keyOf: (row: Row) => TableKey
  selection: ReturnType<typeof useSelection>
  selectable: boolean
  /** All that match are chosen, the ones that are not here as well. */
  allMatching: boolean
  /** A column of buttons that open a row. */
  opens: boolean
  /** A last column for the menu of a row. */
  acts: boolean
  /** The rows are tiles beside each other. */
  tiles: boolean
  oneStop: boolean
  noTotal: boolean
  loading: boolean
  loadingRows: number
  error: string | undefined
  onRetry: (() => void) | undefined
  onRowClick: ((row: Row) => void) | undefined
  rowTo: ((row: Row) => RouteLocationRaw | undefined) | undefined
  rowAttrs: ((row: Row) => Record<string, unknown>) | undefined
  rowName: ((row: Row) => string) | undefined
  /** Another number when the application hands in other slots. */
  drawing: number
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
  tile?: (props: { row: Row }) => unknown
  empty?: () => unknown
}>()
const { t, locale } = useI18n()

/** The same object as before where another order changes nothing in it, or every cell of every row would be drawn again. */
const roles = computed<Record<string, PhoneRole>>((before) => {
  const now = phoneRoles(props.columns, props.sortedBy)
  return before && Object.keys(now).length === Object.keys(before).length && Object.entries(now).every(([key, role]) => before[key] === role) ? before : now
})
/** The column that names a row: the title of a narrow row, the first one unless a column says otherwise. */
const title = computed(() => props.columns.find((column) => roles.value[column.key] === 'title')?.key)
const nameOf = (row: Row): string => props.rowName?.(row) || (title.value === undefined ? '' : textOf(valueOf(row, title.value))) || String(props.keyOf(row))
const linkOf = (row: Row): RouteLocationRaw | undefined => props.rowTo?.(row)
const hasSum = (column: TableColumn): boolean => slots[`total-${column.key}`] !== undefined
/** The name of a group and the word Total reach up to the first sum. What the first column says instead of the word is none. */
const before = computed(() => {
  const first = props.columns.findIndex((column, index) => index > 0 && hasSum(column))
  return first < 0 ? props.columns.length : Math.max(1, first)
})
/** Beside sums the first column only names them: where the columns of all of them had to go, there is nothing to name. */
const summed = (): boolean => props.columns.some((column, index) => hasSum(column) && (index > 0 || Object.keys(slots).filter((name) => name.startsWith('total-')).length === 1))
/** At the foot only up to the first figure: a rule in front of the figures goes on down to the sums. */
const beforeFoot = computed(() => {
  const first = props.columns.findIndex((column, index) => index > 0 && column.align === 'end')
  return first < 0 ? before.value : Math.min(first, before.value)
})
const span = computed(() => props.columns.length + [props.selectable, props.opens, props.acts].filter(Boolean).length)

const list = useTemplateRef<{ $el: HTMLElement } | HTMLElement>('list')
const body = computed(() => (list.value && '$el' in list.value ? list.value.$el : list.value))
const pressable = computed(() => props.onRowClick !== undefined || props.rowTo !== undefined || current.value !== undefined)
const focus = useRowFocus(body, {
  lines: () => props.lines.map((line) => line.id),
  // Rows without a stop of their own, only with fields in them, keep the order of Tab.
  oneStop: () => current.value !== undefined || (props.oneStop && (pressable.value || props.selectable || props.opens)),
  tiles: () => props.tiles,
  home: () => (current.value == null ? undefined : idOf('row', current.value)),
})
const { once, hold, press, onKey, unfold } = useRowActs<Row>({
  lines: () => props.lines, focus, current,
  selection: () => (props.selectable ? props.selection : undefined),
  all: () => { if (props.selection.tickedOf(props.rows.map(props.keyOf)) !== 'all') props.selection.toggleAll(props.rows.map(props.keyOf)) },
  open: () => props.onRowClick,
}, folded, opened)

// ---- What stands in a row: TableCells, with one object of slots for all of them, so only what is its own draws it again ----
const handed = computed(() => {
  void props.drawing
  const names = Object.keys(slots).filter((name) => name === 'actions' || name === 'tile' || name.startsWith('cell-')) as ('actions' | 'tile' | `cell-${string}`)[]
  return { ...Object.fromEntries(names.map((name) => [name, (scope: { row: Row; value: unknown }) => slots[name]?.(scope)])), $stable: true }
})
const cellsOf = (line: RowLine<Row>): VNode => h(TableCells as Component, {
  row: line.row, name: nameOf(line.row), within: line.within && nameOf(line.within), columns: props.columns, roles: roles.value, title: title.value,
  opens: line.opens, open: line.open, ticked: props.selection.chosen.value.has(line.key), to: linkOf(line.row), stops: !pressable.value,
  selectable: props.selectable, takes: props.selection.takes(line.key), opener: props.opens, acts: props.acts, tiles: props.tiles, drawing: props.drawing,
  onTick: (range: boolean) => props.selection[range ? 'extend' : 'toggle'](line.key), onUnfold: () => unfold(line), onDrawn: () => focus.drawnAgain(line.id),
}, handed.value)
/** A row without a link is a stop itself when a press does something. Beside rows that open or lead somewhere, only the arrow keys go to the others. */
function tabOf(line: RowLine<Row>): number | undefined {
  if (pressable.value) return linkOf(line.row) ? undefined : answers(line) || props.oneStop ? 0 : -1
  if (line.opens || (props.selectable && line.level === 0) || !props.opens) return undefined
  return props.oneStop ? 0 : -1
}
/** Of a group with more rows than are here not all are ticked with those, so its box says so only when all that match are chosen. */
function groupTicked(line: GroupLine<Row>): Ticked {
  const ticked = props.selection.tickedOf(line.rows.map(props.keyOf))
  return ticked === 'all' && line.count > line.rows.length && !props.allMatching ? 'some' : ticked
}
const groupName = (line: GroupLine<Row>): string => line.group.label || t('ui.tableNoGroup')
/** A press on it does something. */
const answers = (line: RowLine<Row>): boolean => props.onRowClick !== undefined || current.value !== undefined || line.opens || linkOf(line.row) !== undefined

const lastTicked = (): HTMLElement | undefined => {
  const key = props.selection.last()
  return key === undefined ? undefined : focus.rows().find((line) => line.dataset['line'] === idOf('row', key))
}
/** For the moment when the bar over the rows leaves with the focus: the row that was ticked last or, after "Select all", the one somebody was on, or what has its place then. False: there is none. */
function placeOfLast(): () => boolean {
  const last = lastTicked() ?? focus.latest()
  const at = last ? focus.rows().indexOf(last) : -1
  return () => {
    const rows = focus.rows().filter((line) => line.querySelector(tickBox))
    const row = last && rows.includes(last) ? last : rows[Math.min(Math.max(0, at), rows.length - 1)]
    row?.querySelector<HTMLElement>(tickBox)?.focus({ preventScroll: true })
    return row !== undefined
  }
}
/** The row that was ticked last comes out from under what sticks at the top. */
function showLast(): void {
  lastTicked()?.scrollIntoView({ block: 'nearest' })
}
defineExpose({ placeOfLast, showLast })

/** Of so many rows none slides. Then they stand in a plain <tbody>: to find out what may slide, Vue measures every row at every tick, a tenth of a second with 500 of them. Another body makes all rows anew, and with them what somebody is typing in one, so a list that only grew keeps the one it has. */
const many = ref(props.lines.length > limit)
watch(() => props.lines.map((line) => line.id), (now, was) => {
  if (was.length === 0) many.value = now.length > limit
  if (many.value || now.length <= limit || stays(was, now)) return
  many.value = true
  // All rows are made anew, so the focus goes to the one it was on.
  const id = focus.lineAt(document.activeElement)?.dataset['line']
  if (id !== undefined) void nextTick(() => focus.focus(focus.rows().find((line) => line.dataset['line'] === id)))
})

// Rows slide and a new one fades in (D118) on the change of a list that stays the same one; other
// columns change the heights of the rows. A change that starts above the screen swaps at once: the
// browser holds the row being read by scrolling along, and rows in motion make WebKit give that up.
const moves = ref(false)
watch([() => props.lines.map((line) => line.id), () => props.columns.map(({ key }) => key).join()], ([now, columns], [was, had]) => {
  const first = focus.rows()[was.findIndex((id, index) => id !== now[index])]
  moves.value = columns === had && follows(was, now) && (!first || first.getBoundingClientRect().bottom >= 0)
  if (moves.value) void nextTick(along())
  if (!isOwn()) return
  const own = arrivals(was, now, performance.now() - left.at < shown ? left.rows : 0)
  const here = new Set(now)
  const gone = was.filter((id) => !here.has(id)).length
  if (gone > 0) left = { rows: gone, at: performance.now() }
  if (own.length === 0) return
  arrived.value = new Set(own)
  clearTimeout(timer)
  timer = setTimeout(() => (arrived.value = new Set()), shown)
})
const foot = useTemplateRef<HTMLElement>('foot')
let sliding: Animation | undefined
/** The sums, and what stands under the table, go with the rows. Call it before the rows change, and what it gives when they have. */
function along(): () => void {
  const box = body.value?.closest<HTMLElement>('.ui-table__box')
  const room = box && roomOf(box)
  const from = foot.value?.getBoundingClientRect().top
  return () => {
    const sums = foot.value
    sliding?.cancel()
    const by = sums && from !== undefined ? from - sums.getBoundingClientRect().top : 0
    const tempo = Math.abs(by) > 1 ? tempoOf(sums!) : undefined
    if (tempo) sliding = sums!.animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], tempo)
    room?.()
  }
}
/** A row that goes is gone at once. */
const slides = computed(() => ({ tag: 'tbody', name: moves.value ? 'ui-list' : 'ui-still', css: moves.value, onLeave: (_row: Element, done: () => void) => done() }))
/** How long, in ms. */
const shown = 1500
/** The rows the person's own act took away last: the next page fills their places a moment later. */
let left = { rows: 0, at: -Infinity }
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
        <td v-if="tiles" class="ui-table__tile" role="cell"><Skeleton shape="rect" height="100%" /></td>
        <td v-for="(column, index) in columns" :key="column.key" class="ui-table__cell" role="cell" :data-first="index === 0 || undefined" :data-phone="roles[column.key]" :data-align="column.align" :data-day="isDay(column)"><Skeleton class="ui-table__bone" /></td>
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

  <component :is="many ? 'tbody' : TransitionGroup" v-else ref="list" class="ui-table__rows" v-bind="many ? {} : slides" role="rowgroup" :data-moves="moves || undefined" :data-selectable="selectable || undefined"
    @mousedown="hold" @click.capture="once" @click="press" @keydown="onKey" @focusin="focus.enter">
    <template v-for="line in lines" :key="line.id">
      <tr v-if="line.kind === 'group'" class="ui-table__group" role="row" :data-line="line.id" :data-group="line.group.key" :data-open="line.open || undefined">
        <td v-if="selectable" class="ui-table__select" role="cell" @click.self="selection.toggleAll(line.rows.map(keyOf))">
          <Checkbox v-if="line.rows.length > 0" class="ui-table__check" :model-value="groupTicked(line) === 'all'" :indeterminate="groupTicked(line) === 'some'"
            :label="t('ui.selectRow', { row: groupName(line) })" hide-label @update:model-value="selection.toggleAll(line.rows.map(keyOf))" />
        </td>
        <th :colspan="before + (opens ? 1 : 0)" class="ui-table__name" role="rowheader" scope="colgroup">
          <button type="button" class="ui-table__fold" data-stop :aria-expanded="line.open" @click="unfold(line)">
            <span class="ui-table__label"><slot name="group" :group="line.group" :rows="line.rows">{{ groupName(line) }}</slot></span>
            <span class="ui-table__count">{{ ` ${new Intl.NumberFormat(locale).format(line.count)}` }}</span>
            <Icon name="chevron-right" size="sm" class="ui-table__chevron" />
          </button>
        </th>
        <td v-for="column in columns.slice(before)" :key="column.key" class="ui-table__cell" role="cell" :data-align="column.align" :data-day="isDay(column)" :data-phone="roles[column.key]" :data-label="column.label" :data-unit="hasSum(column) ? column.unit : undefined">
          <slot v-if="hasSum(column)" :name="`total-${column.key}`" :rows="line.rows" :group="line.group" />
        </td>
        <td v-if="acts" class="ui-table__actions" role="cell"><slot name="group-actions" :group="line.group" :rows="line.rows" /></td>
      </tr>

      <tr v-else-if="line.kind === 'row'" v-bind="rowAttrs?.(line.row)" :class="['ui-table__row', { 'ui-changed': arrived.has(line.id) }]" role="row" :data-line="line.id" :data-key="line.key" :data-even="line.nth % 2 === 1 || undefined" :data-level="line.level || undefined" :data-open="line.open || undefined"
        :style="{ '--_level': line.level || undefined }" :data-state="selection.chosen.value.has(line.top) ? 'selected' : undefined" :aria-current="current === line.key || undefined" :tabindex="tabOf(line)" :data-pressable="answers(line) || undefined">
        <component :is="cellsOf(line)" />
      </tr>

      <tr v-else class="ui-table__inside" role="row">
        <td :colspan="span" role="cell"><div v-if="line.kind === 'detail'" class="ui-table__within"><slot name="detail" :row="line.row" /></div><template v-else><span class="ui-visually-hidden">{{ t('ui.loading') }}</span><Skeleton width="12rem" /></template></td>
      </tr>
    </template>
  </component>

  <tfoot v-if="rows.length > 0 && !noTotal && !tiles && summed()" ref="foot" class="ui-table__foot" role="rowgroup">
    <tr role="row">
      <td v-if="selectable" class="ui-table__select" role="cell" />
      <td v-if="opens" class="ui-table__opener" role="cell" />
      <th :colspan="beforeFoot" class="ui-table__name" role="rowheader" scope="row"><slot v-if="hasSum(columns[0]!)" :name="`total-${columns[0]!.key}`" :rows="rows" :group="undefined" /><template v-else>{{ t('ui.tableTotal') }}</template></th>
      <td v-for="column in columns.slice(beforeFoot)" :key="column.key" class="ui-table__cell" role="cell" :data-align="column.align" :data-day="isDay(column)" :data-phone="roles[column.key]" :data-label="column.label" :data-unit="hasSum(column) ? column.unit : undefined">
        <slot v-if="hasSum(column)" :name="`total-${column.key}`" :rows="rows" :group="undefined" />
      </td>
      <td v-if="acts" class="ui-table__actions" role="cell" />
    </tr>
  </tfoot>
</template>

<style scoped src="./rows.css"></style>
<style scoped src="./rows.phone.css"></style>
<style scoped src="./tiles.css"></style>
