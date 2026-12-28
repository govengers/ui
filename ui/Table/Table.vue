<script lang="ts">
export type { TableColumn, TableGroup, TableKey, TableSort } from './table'
</script>

<script setup lang="ts" generic="Row extends object">
// Table: the one data table (D32). A semantic <table> whose rows take two lines when its own box is
// narrower than 34rem. It draws what it is given: the page owns the data, the order and the sums. This
// file is the frame: toolbar or selection bar, the box that scrolls, the head. The rows are TableRows.
// The roles are explicit, because display: flex on the parts of a table drops them in Safari.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import { linesOf } from './lines'
import SelectionBar from './SelectionBar.vue'
import type { TableColumn, TableGroup, TableKey, TableSort } from './table'
import TableHead from './TableHead.vue'
import TablePhoneBar from './TablePhoneBar.vue'
import TableRows from './TableRows.vue'
import TableTip from './TableTip.vue'
import { useSelection } from '../selection'
import { useWidths, type Widths } from './useWidths'

const props = withDefaults(defineProps<{
  columns: TableColumn[]
  rows: Row[]
  rowKey: keyof Row | ((row: Row) => TableKey)
  /** The table's name, read by assistive technology. */
  caption?: string | undefined
  /** Rows that are here stay and a line runs under the head; without rows there are placeholders. */
  loading?: boolean | undefined
  loadingRows?: number | undefined
  /** Why the rows could not be read, as a sentence. Rows from before stay. */
  error?: string | undefined
  /** Bound by `@retry`. */
  onRetry?: (() => void) | undefined
  /** Why the rows may be old, as a sentence: the connection is lost. It stands quietly under them. */
  stale?: string | undefined
  selectable?: boolean | undefined
  /** How many rows match altogether: with more than are here, the bar offers to select them all. */
  matching?: number | undefined
  groupBy?: keyof Row | ((row: Row) => TableKey) | undefined
  /** Order, names and counts of the groups; without it they come as the rows do. */
  groups?: TableGroup[] | undefined
  /** Sums in the heads of the groups, none at the foot: groups in several currencies. */
  groupTotalsOnly?: boolean | undefined
  /** The rows inside a row: undefined for none, an empty list while they are on their way. */
  children?: ((row: Row) => Row[] | undefined) | undefined
  /** Which rows have something in the `detail` slot; all without it. */
  hasDetail?: ((row: Row) => boolean) | undefined
  /** The page of a row: its first cell is the link, and a press anywhere on the row follows it. */
  rowTo?: ((row: Row) => RouteLocationRaw) | undefined
  /** Bound by `@row-click`; a prop, so that rows look and act pressable only when someone listens. */
  onRowClick?: ((row: Row) => void) | undefined
  /** Attributes and listeners for a row: a class, what `useDrag` binds. */
  rowAttrs?: ((row: Row) => Record<string, unknown>) | undefined
  /** All rows together are one tab stop and the arrow keys go through them; so always with `current`. */
  oneStop?: boolean | undefined
  density?: 'compact' | 'comfortable' | undefined
  /** No box of its own: in a flush Card, in a pane. */
  frameless?: boolean | undefined
  /** It scrolls in itself and is at most this high: a CSS length, `100%` for the whole pane. */
  height?: string | undefined
  resizable?: boolean | undefined
}>(), { loadingRows: 5 })

const sort = defineModel<TableSort | null>('sort', { default: null })
const selected = defineModel<TableKey[]>('selected', { default: () => [] })
const allMatching = defineModel<boolean>('allMatching', { default: false })
const folded = defineModel<TableKey[]>('folded', { default: () => [] })
const opened = defineModel<TableKey[]>('opened', { default: () => [] })
const current = defineModel<TableKey | null | undefined>('current')
const widths = defineModel<Widths>('widths', { default: () => ({}) })

const slots = defineSlots<{
  [cell: `cell-${string}`]: (props: { row: Row; value: unknown }) => unknown
  [total: `total-${string}`]: (props: { rows: Row[]; group: TableGroup | undefined }) => unknown
  toolbar?: () => unknown
  bulk?: (props: { selected: TableKey[]; allMatching: boolean }) => unknown
  selection?: (props: { selected: TableKey[]; rows: Row[]; words: string }) => unknown
  actions?: (props: { row: Row }) => unknown
  detail?: (props: { row: Row }) => unknown
  group?: (props: { group: TableGroup; rows: Row[] }) => unknown
  'group-actions'?: (props: { group: TableGroup; rows: Row[] }) => unknown
  empty?: () => unknown
}>()
const { t, locale } = useI18n()
const cells = () => Object.keys(slots).filter((name): name is `cell-${string}` => /^(cell|total)-/.test(name))

const read = (row: Row, by: keyof Row | ((row: Row) => TableKey)): TableKey => (typeof by === 'function' ? by(row) : row[by] as TableKey)
const keyOf = (row: Row): TableKey => read(row, props.rowKey)
const lines = computed(() => linesOf<Row>({
  rows: props.rows, keyOf, groups: props.groups, childrenOf: props.children, folded: new Set(folded.value), opened: new Set(opened.value),
  groupOf: props.groupBy === undefined ? undefined : (row) => read(row, props.groupBy!),
  hasDetail: slots.detail && ((row) => props.hasDetail?.(row) ?? true),
}))
const opens = computed(() => slots.detail !== undefined || props.children !== undefined)
const acts = computed(() => slots.actions !== undefined || slots['group-actions'] !== undefined)

// ---- The ticked rows ----
const body = useTemplateRef('body')
const here = computed(() => props.rows.map(keyOf))
const selection = useSelection(selected, () => lines.value.flatMap((line) => (line.kind === 'row' && line.level === 0 ? [line.key] : [])))
const ticked = computed(() => selection.tickedOf(here.value))
const selecting = computed(() => selected.value.length > 0)
const matchingToo = computed(() => (ticked.value === 'all' && (props.matching ?? 0) > props.rows.length ? props.matching : undefined))
// All that match stay chosen from page to page, until one of them is unticked.
watch(here, (keys) => { if (allMatching.value) selected.value = [...new Set([...selected.value, ...keys])] })
watch(selected, (now, was) => {
  const left = new Set(now)
  if (was.some((key) => !left.has(key))) allMatching.value = false
})
const tickedRows = computed(() => props.rows.filter((row) => selection.chosen.value.has(keyOf(row))))
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
/** Rows that were ticked and are not here now, under another filter or on another page, are said: what is done with the ticked ones is done with them too. */
const words = computed(() => {
  if (allMatching.value) return t('ui.selectedAll', { n: number(props.matching ?? selected.value.length) })
  const away = selected.value.length - tickedRows.value.length
  return t(away > 0 ? 'ui.selectedAway' : 'ui.selectedCount', { n: number(selected.value.length), away: number(away) })
})
const toggleAll = (): void => selection.toggleAll(here.value)
const clear = (): void => { selected.value = [] }
// The bar leaves with the button that has the focus: Clear, or the one that did something with the rows.
const top = useTemplateRef<HTMLElement>('top')
watch(selecting, (now) => {
  const back = !now && top.value?.contains(document.activeElement) && body.value?.placeOfLast()
  if (back) void nextTick(back)
})
function onEscape(event: KeyboardEvent): void {
  if (!selecting.value || event.defaultPrevented || (event.target as Element).closest('[popover], dialog, input:not([type="checkbox"]), textarea')) return
  event.preventDefault()
  clear()
}

// ---- The box: one that scrolls would hold the head in itself, so it scrolls only when the columns need it ----
const root = useTemplateRef<HTMLElement>('root')
const box = useTemplateRef<HTMLElement>('box')
/** In rem: how wide the table is itself. */
const width = ref(Infinity)
const shown = computed(() => props.columns.filter((column) => column.from === undefined || width.value >= column.from))
const { held, total, measured, drag, press, reset } = useWidths(root, widths, () => shown.value.map((column) => column.key))
/** Where the columns stood when the last row went: they stay there until new ones come. */
const kept = shallowRef<Widths>()
watch(() => lines.value.length > 0, (some) => { kept.value = some ? undefined : measured() })
const widthOf = (column: TableColumn, index: number): string | undefined => {
  const px = held.value ? widths.value[column.key] : kept.value?.[column.key]
  if (!px) return column.width
  return index < shown.value.length - 1 ? `${px}px` : undefined
}
const wide = ref(false)
/** What the button at the end of a narrow row takes of it: a menu or a word. */
const room = ref<string>()
const scrolled = ref(false)
let observer: ResizeObserver | undefined
onMounted(() => {
  const table = box.value!.querySelector('table')!
  observer = new ResizeObserver(() => {
    width.value = root.value!.clientWidth / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
    wide.value = table.offsetWidth > box.value!.clientWidth + 1
    const cell = table.querySelector<HTMLElement>('.ui-table__row > .ui-table__actions')
    room.value = cell ? `${cell.offsetWidth}px` : undefined
  })
  observer.observe(box.value!)
  observer.observe(table)
})
onBeforeUnmount(() => observer?.disconnect())
// Retry goes when the read goes on; the focus stays with the table.
watch(() => props.error, (now) => {
  if (!now && root.value?.querySelector('.ui-table__failed, .ui-table__stale')?.contains(document.activeElement)) void nextTick(rememberFocus())
})
</script>

<template>
  <div ref="root" class="ui-table" :data-density="density" :data-frameless="frameless || undefined" :data-selectable="selectable || undefined" :data-opens="opens || undefined" :data-grouped="groupBy !== undefined || undefined"
    :data-own-box="height !== undefined || undefined" :data-selecting="selecting || undefined" :style="{ '--_height': height, '--_acts': room }" @keydown.esc="onEscape">
    <div v-if="$slots.toolbar" class="ui-table__toolbar"><div class="ui-table__tools"><slot name="toolbar" /></div></div>
    <div ref="top" class="ui-table__top" :data-over="$slots.toolbar ? 'toolbar' : 'head'">
      <TablePhoneBar v-if="(rows.length > 0 || loading) && (selectable || columns.some((column) => column.sortable))" class="ui-table__order" :columns :sort :selectable="!!selectable" :ticked :disabled="rows.length === 0" :inert="selecting || undefined" @sort="sort = $event" @all="toggleAll" />
      <Transition name="ui-table-bar">
        <SelectionBar v-if="selecting" class="ui-table__bar" :words :ticked :here="rows.length" :matching="allMatching ? undefined : matchingToo" :over="$slots.toolbar ? 'toolbar' : 'head'" @all="toggleAll" @matching="allMatching = true" @clear="clear">
          <template v-if="$slots.selection" #words><slot name="selection" :selected="selected" :rows="tickedRows" :words /></template>
          <template v-if="$slots.bulk" #default><slot name="bulk" :selected="selected" :all-matching="allMatching" /></template>
        </SelectionBar>
      </Transition>
      <!-- It is there before its words are, or the first tick goes unheard. -->
      <p v-if="selectable" class="ui-visually-hidden" role="status">{{ selecting ? words : '' }}</p>
    </div>

    <div ref="box" class="ui-table__box" :data-wide="wide || undefined" :data-scrolled="scrolled || undefined" :tabindex="wide ? 0 : undefined" :role="wide ? 'group' : undefined" :aria-label="wide ? caption : undefined"
      @scroll.passive="scrolled = box!.scrollLeft !== 0">
      <span v-if="loading && lines.length > 0" class="ui-table__busy" />
      <table class="ui-table__table" role="table" :aria-busy="loading || undefined" :data-held="held || undefined" :style="{ minWidth: held ? `${total}px` : undefined }">
        <caption v-if="caption" class="ui-visually-hidden">{{ caption }}</caption>
        <colgroup>
          <col v-if="selectable" class="ui-table__col-select">
          <col v-if="opens" class="ui-table__col-open">
          <col v-for="(column, index) in shown" :key="column.key" :style="{ width: widthOf(column, index) }">
          <col v-if="acts" class="ui-table__col-actions">
        </colgroup>
        <TableHead :columns="shown" :sort :selectable="!!selectable" :ticked :disabled="rows.length === 0" :opens :actions="acts" :resizable="!!resizable" :inert="(selecting && !$slots.toolbar) || undefined"
          @sort="sort = $event" @all="toggleAll" @drag="drag" @press="press" @reset="reset" />
        <TableRows ref="body" v-model:folded="folded" v-model:opened="opened" v-model:current="current" :columns="shown" :rows :lines :key-of="keyOf" :selection :selectable="!!selectable" :opens :acts :one-stop="!!oneStop"
          :no-total="!!groupTotalsOnly" :loading="!!loading" :loading-rows="loadingRows" :error :on-retry="onRetry" :on-row-click="onRowClick" :row-to="rowTo" :row-attrs="rowAttrs">
          <template v-for="name in cells()" :key="name" #[name]="scope"><slot :name="name" v-bind="scope" /></template>
          <template v-if="$slots.actions" #actions="scope"><slot name="actions" v-bind="scope" /></template>
          <template v-if="$slots.detail" #detail="scope"><slot name="detail" v-bind="scope" /></template>
          <template v-if="$slots.group" #group="scope"><slot name="group" v-bind="scope" /></template>
          <template v-if="$slots['group-actions']" #group-actions="scope"><slot name="group-actions" v-bind="scope" /></template>
          <template v-if="$slots.empty" #empty><slot name="empty" /></template>
        </TableRows>
      </table>
    </div>
    <div v-if="error && lines.length > 0" class="ui-table__stale" role="alert">
      <Icon name="circle-exclamation-point" size="sm" /><p>{{ error }}</p>
      <Button v-if="onRetry" size="sm" :loading="loading" @click="onRetry()">{{ t('ui.retry') }}</Button>
    </div>
    <div v-else-if="stale && lines.length > 0" class="ui-table__stale" data-quiet role="status"><Icon name="clock" size="sm" /><p>{{ stale }}</p></div>
    <TableTip :root="root" />
  </div>
</template>

<style scoped src="./Table.css"></style>
