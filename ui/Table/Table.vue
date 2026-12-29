<script lang="ts">
export type { TableColumn, TableGroup, TableKey, TableSort } from './table'
</script>

<script setup lang="ts" generic="Row extends object">
// Table: the one data table (D32). A semantic <table> whose rows take two lines when its own box is
// narrower than 34rem. It draws what it is given: the page owns the data, the order and the sums. This
// file is the frame: toolbar or selection bar, the box that scrolls, the head. The rows are TableRows.
// The roles are explicit, because display: flex on the parts of a table drops them in Safari.
import { computed, nextTick, onBeforeUpdate, provide, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import Button from '../Button/Button.vue'
import { goOnAt } from '../focus'
import Icon from '../Icon/Icon.vue'
import { linesOf } from './lines'
import { stays } from './moves'
import SelectionBar from './SelectionBar.vue'
import { absentColumns, absentIn, hasRoom, phoneWidth, type TableColumn, type TableGroup, type TableKey, type TableSort } from './table'
import TableHead from './TableHead.vue'
import TablePhoneBar from './TablePhoneBar.vue'
import TableRows from './TableRows.vue'
import { useSelection } from '../selection'
import CutTip from '../Tooltip/CutTip.vue'
import { useRoom } from './useRoom'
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
  /** Which rows have a box; all without it. A row that holds the field for a new one has nothing to tick. */
  rowSelectable?: ((row: Row) => boolean) | undefined
  /** The server stopped counting at `matching`, there are more: "Select all 1,000+". */
  capped?: boolean | undefined
  groupBy?: keyof Row | ((row: Row) => TableKey) | undefined
  /** Order, names and counts of the groups; without it they come as the rows do. */
  groups?: TableGroup[] | undefined
  /** Sums in the heads of the groups, none at the foot: groups in several currencies. */
  groupTotalsOnly?: boolean | undefined
  /** The rows inside a row: undefined for none, an empty list while they are on their way. */
  children?: ((row: Row) => Row[] | undefined) | undefined
  /** Which rows have something in the `detail` slot; all without it. */
  hasDetail?: ((row: Row) => boolean) | undefined
  /** The page of a row: its first cell is the link, and a press anywhere on the row follows it. Undefined for a row that has none. */
  rowTo?: ((row: Row) => RouteLocationRaw | undefined) | undefined
  /** Bound by `@row-click`; a prop, so that rows look and act pressable only when someone listens. */
  onRowClick?: ((row: Row) => void) | undefined
  /** What names a row in its box, its button and its menu, where the first column alone would name two alike. */
  rowName?: ((row: Row) => string) | undefined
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
  /** On a phone: `lines` puts a row into two lines; `columns` keeps the columns, which go by beside the names. For a matrix, where a figure says nothing without those around it. */
  narrow?: 'lines' | 'columns' | undefined
  /** `false`: a bar of the page offers the order, so narrow rows have no line of their own for it. Then the toolbar gives its place to the ticked rows. */
  phoneBar?: boolean | undefined
}>(), { loadingRows: 5, phoneBar: true, narrow: 'lines' })

const sort = defineModel<TableSort | null>('sort', { default: null })
const selected = defineModel<TableKey[]>('selected', { default: () => [] })
const allMatching = defineModel<boolean>('allMatching', { default: false })
const folded = defineModel<TableKey[]>('folded', { default: () => [] })
const opened = defineModel<TableKey[]>('opened', { default: () => [] })
const current = defineModel<TableKey | null | undefined>('current')
const widths = defineModel<Widths>('widths', { default: () => ({}) })

/** The columns that are not drawn, because the table is too narrow for them: `from`, `hideOnPhone`. At mount, too. */
const emit = defineEmits<{ absent: [keys: string[]] }>()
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
  /** With it the rows are tiles: this on top, the name and the details under it. */
  tile?: (props: { row: Row }) => unknown
  empty?: () => unknown
}>()
const { t, locale } = useI18n()
const cells = () => Object.keys(slots).filter((name): name is `cell-${string}` => /^(cell|total)-/.test(name))

const read = (row: Row, by: keyof Row | ((row: Row) => TableKey)): TableKey => (typeof by === 'function' ? by(row) : row[by] as TableKey)
const keyOf = (row: Row): TableKey => read(row, props.rowKey)
/** Heads of groups without rows say "none": not while nobody knows. */
const unknown = computed(() => props.rows.length === 0 && (props.loading || props.error !== undefined))
/** A slot that comes or goes is nothing a computed hears of, so it is asked before each drawing. */
const detailed = ref(slots.detail !== undefined)
onBeforeUpdate(() => { detailed.value = slots.detail !== undefined })
/** A matrix has no two lines, so it knows nothing of their places. */
const columns = computed<readonly TableColumn[]>(() => (props.narrow === 'columns' ? props.columns.map(({ phone: _phone, hideOnPhone: _hidden, ...column }) => column) : props.columns))
const lines = computed(() => (unknown.value ? [] : linesOf<Row>({
  rows: props.rows, keyOf, groups: props.groups, childrenOf: props.children, folded: new Set(folded.value), opened: new Set(opened.value),
  groupOf: props.groupBy === undefined ? undefined : (row) => read(row, props.groupBy!),
  hasDetail: detailed.value ? (row) => props.hasDetail?.(row) ?? true : undefined,
})))
/** The first rows are on their way, or those inside one that is open. Not while the reason still stands there why they did not come: its button says that it tries again. */
const waiting = computed(() => (props.loading && props.rows.length === 0 && !props.error) || lines.value.some((line) => line.kind === 'pending'))
const opens = computed(() => detailed.value || props.children !== undefined)
const acts = (): boolean => slots.actions !== undefined || slots['group-actions'] !== undefined
/** Another number when the application hands in other slots: every row is drawn again then, and otherwise only those with a change of their own. */
let given: unknown[] = []
let drawing = 0
function drawn(): number {
  const now = Object.entries(slots).flat()
  if (now.length !== given.length || now.some((each, index) => each !== given[index])) drawing += 1
  given = now
  return drawing
}

// ---- The ticked rows ----
const body = useTemplateRef('body')
const without = computed(() => new Set(props.rowSelectable === undefined ? [] : props.rows.filter((row) => !props.rowSelectable!(row)).map(keyOf)))
const here = computed(() => props.rows.map(keyOf).filter((key) => !without.value.has(key)))
const selection = useSelection(selected, () => lines.value.flatMap((line) => (line.kind === 'row' && line.level === 0 ? [line.key] : [])), (key) => !without.value.has(key))
const ticked = computed(() => selection.tickedOf(here.value))
/** Without the boxes nobody sees what is ticked, and no bar may act on it. */
const selecting = computed(() => !!props.selectable && selected.value.length > 0)
/** Somebody went back into the toolbar, to look for more to tick: it has its place again and the bar stands at the foot, until nothing is ticked. */
const looking = ref(false)
const toolbar = useTemplateRef<HTMLElement>('toolbar')
function look(): void {
  looking.value = true
  toolbar.value?.querySelector<HTMLElement>('input, button')?.focus()
}
/** What it lies on has something to go back to; a line of words has not. */
const covers = (): boolean => place() === 'top' && toolbar.value?.querySelector('input, button, select, textarea, a[href]') != null
const matchingToo = computed(() => (ticked.value === 'all' && (props.matching ?? 0) > props.rows.length ? props.matching : undefined))
// All that match stay chosen from page to page, until one of them is unticked; also when the page comes back with it.
watch([here, allMatching], ([keys, all]) => {
  if (all && selection.tickedOf(keys) !== 'all') selected.value = [...new Set([...selected.value, ...keys])]
}, { immediate: true })
watch(selected, (now, was) => {
  const left = new Set(now)
  const known = new Set(here.value)
  if ((was.length > 0 && now.length === 0) || was.some((key) => known.has(key) && !left.has(key))) allMatching.value = false
})
/** All that match, and nothing else: what was ticked under another filter is none of them. */
function takeMatching(): void {
  selected.value = [...here.value]
  allMatching.value = true
}
const tickedRows = computed(() => props.rows.filter((row) => selection.chosen.value.has(keyOf(row))))
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
const inSight = computed(() => new Set(lines.value.flatMap((line) => (line.kind === 'row' ? [line.key] : []))))
/** Ticked rows that nobody sees now, on another page, under another filter or in a folded group, are said: what is done with the ticked ones is done with them too. */
const words = computed(() => {
  if (allMatching.value) return t('ui.selectedAll', { n: `${number(props.matching ?? selected.value.length)}${props.capped ? '+' : ''}` })
  const away = selected.value.filter((key) => !inSight.value.has(key)).length
  return t(away > 0 ? 'ui.selectedAway' : 'ui.selectedCount', { n: number(selected.value.length), away: number(away) })
})
const toggleAll = (): void => selection.toggleAll(here.value)
const clear = (): void => { selected.value = [] }
// The bar leaves with the button that has the focus: Clear, or the one that did something with the rows.
const top = useTemplateRef<HTMLElement>('top')
/** What somebody searches for stays to be read beside what they tick: it says of what. */
const searched = (): boolean => [...toolbar.value?.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"], [type="radio"])') ?? []].some((input) => input.value !== '')
watch(selecting, (now) => {
  // Not when it goes: it fades where it stood.
  if (now) looking.value = searched()
  const back = !now && top.value?.contains(document.activeElement) ? body.value?.placeOfLast() : undefined
  if (back) void nextTick(() => back() || goOnAt(box.value))
  // Where the page has scrolled, the bar and the head under it take the room of one row more.
  if (now && slots.toolbar) void nextTick(() => body.value?.showLast())
})
function onEscape(event: KeyboardEvent): void {
  const target = event.target as Element
  // A menu or a dialog that hangs in the table closes; one that the table stands in stays until nothing is ticked.
  if (!selecting.value || event.defaultPrevented || target.matches('input:not([type="checkbox"]), textarea') || root.value?.contains(target.closest('[popover], dialog'))) return
  event.preventDefault()
  clear()
}

// ---- The box and its columns ----
const root = useTemplateRef<HTMLElement>('root')
const box = useTemplateRef<HTMLElement>('box')
const { width, px, wide, acts: room, beside, scrolled, more, look: atSides } = useRoom(root, box)
/** What the rows are in the order of stays, however narrow it is: an order by something that cannot be seen looks like none.
    The same array as before where another order changes no column, or every cell of every row would be drawn again. */
const shown = computed<readonly TableColumn[]>((before) => {
  const now = columns.value.filter((column) => column.key === sort.value?.key || hasRoom(column, width.value))
  return before?.length === now.length && now.every((column, index) => column === before[index]) ? before : now
})
const absent = computed(() => absentIn(columns.value, width.value, sort.value?.key))
provide(absentColumns, absent)
watch(() => absent.value.join('\n'), () => emit('absent', absent.value), { immediate: true })
const { held, total, made, now, most, measured, look: readWidths, drag, press, reset } = useWidths(root, widths, () => shown.value.map((column) => column.key), () => px.value)
// An edge says how wide its column is, also after the table got another width.
watch([px, shown], () => { if (props.resizable) readWidths() }, { flush: 'post' })
/** Where the columns stood when the last row went: they stay there until new ones come. */
const kept = shallowRef<Widths>()
watch(() => lines.value.length > 0, (some) => { kept.value = some ? undefined : measured() })
// From the first tick on, too, as long as it is this list: the foot may add up the ticked rows then, and with a shorter sum, or
// with the longer one again, every column would move.
watch(selecting, (now) => { if (now && cells().some((name) => name.startsWith('total-'))) kept.value ??= measured(true) })
watch([() => lines.value.map((line) => line.id), shown, px], ([now, list, room], [was, had, before]) => {
  if (list !== had || room !== before || (now.length > 0 && !stays(was, now))) kept.value = undefined
})
const widthOf = (column: TableColumn, index: number): string | undefined => {
  const wanted = held.value ? made.value[column.key] : kept.value?.[column.key]
  if (!wanted) return column.width
  return index < shown.value.length - 1 ? `${wanted}px` : undefined
}
/** Asked in the template, too: a page that changes from rows to tiles changes the slot alone. */
const tiles = (): boolean => slots.tile !== undefined
/** Tiles have no head for the order; narrow, a bar of the page offers it. */
const bar = (): false | 'narrow' | 'always' | 'wide' => (!tiles() ? props.phoneBar && props.narrow === 'lines' && 'narrow' : props.phoneBar ? 'always' : 'wide')
/** Where the bar of the ticked rows lies: on the toolbar, over tiles on their order, at the lower edge, also while somebody looks for more. */
const place = (): 'top' | 'order' | 'foot' => (!slots.toolbar ? 'foot' : tiles() && width.value > phoneWidth ? 'order' : looking.value ? 'foot' : 'top')
// What stands instead of rows, or says that they are old, goes with the button that was pressed: Retry, "Book a
// delivery". The focus stays with the table, also where nothing in it can be pressed.
watch([() => props.error, () => lines.value.length > 0], () => {
  const pressed = document.activeElement
  if (root.value?.querySelector('.ui-table__none, .ui-table__stale')?.contains(pressed)) void nextTick(() => pressed?.isConnected || goOnAt(box.value))
})
</script>

<template>
  <div ref="root" class="ui-table" :data-density="density" :data-frameless="frameless || undefined" :data-selectable="selectable || undefined" :data-opens="opens || undefined" :data-acts="$slots.actions ? '' : undefined" :data-grouped="groupBy !== undefined || undefined"
    :data-tiles="tiles() || undefined" :data-own-box="height !== undefined || undefined" :data-columns="narrow !== 'columns' ? undefined : width > phoneWidth ? 'wide' : 'narrow'" :data-selecting="selecting ? place() : undefined" :style="{ '--_height': height, '--_acts': room, '--_beside': beside, '--_room': px < Infinity ? `${px}px` : undefined }" @keydown.esc="onEscape">
    <div v-if="$slots.toolbar" ref="toolbar" class="ui-table__toolbar" @focusin="looking = selecting"><div class="ui-table__tools"><slot name="toolbar" /></div></div>
    <div ref="top" class="ui-table__top" :data-place="place()">
      <TablePhoneBar v-if="bar() && (rows.length > 0 || loading || (selecting && tiles())) && (selectable || columns.some((column) => column.sortable))" class="ui-table__order" :when="bar() || 'narrow'" :columns :sort :selectable="!!selectable" :ticked :disabled="rows.length === 0" :inert="(selecting && place() === 'order') || undefined" @sort="sort = $event" @all="toggleAll" />
      <!-- On its way out nothing in it can be pressed: a payment would be recorded twice. -->
      <Transition name="ui-table-bar" @before-leave="(bar: Element) => bar.toggleAttribute('inert', true)">
        <SelectionBar v-if="selecting" class="ui-table__bar" :words :ticked :here="here.length" :matching="allMatching ? undefined : matchingToo" :capped :alone="!phoneBar && narrow === 'lines'" :covers="covers()" @all="toggleAll" @matching="takeMatching" @clear="clear" @look="look">
          <template v-if="$slots.selection" #words><slot name="selection" :selected="selected" :rows="tickedRows" :words /></template>
          <template v-if="$slots.bulk" #default><slot name="bulk" :selected="selected" :all-matching="allMatching" /></template>
        </SelectionBar>
      </Transition>
      <!-- It is there before its words are, or the first tick goes unheard. -->
      <p class="ui-visually-hidden" role="status"><slot v-if="selecting" name="selection" :selected="selected" :rows="tickedRows" :words>{{ words }}</slot><template v-else>{{ waiting ? t('ui.loading') : '' }}</template></p>
    </div>

    <div ref="box" class="ui-table__box" :data-wide="wide || undefined" :data-scrolled="scrolled || undefined" :data-more="more || undefined" :tabindex="wide ? 0 : undefined" :role="wide ? 'group' : undefined" :aria-label="wide ? caption : undefined"
      @scroll.passive="atSides">
      <div class="ui-table__sheet">
        <span v-if="loading && lines.length > 0" class="ui-table__busy" />
        <table class="ui-table__table" role="table" :aria-busy="loading || undefined" :data-held="held || undefined" :style="{ minWidth: held ? `${total}px` : undefined }">
          <caption v-if="caption" class="ui-visually-hidden">{{ caption }}</caption>
          <colgroup>
            <col v-if="selectable" class="ui-table__col-select">
            <col v-if="opens" class="ui-table__col-open">
            <col v-for="(column, index) in shown" :key="column.key" :style="{ width: widthOf(column, index) }">
            <col v-if="acts()" class="ui-table__col-actions">
          </colgroup>
          <TableHead :columns="shown" :sort :selectable="!!selectable" :ticked :disabled="rows.length === 0" :opens :actions="acts()" :resizable="!!resizable && width > phoneWidth" :now :most
            @sort="sort = $event" @all="toggleAll" @drag="drag" @press="press" @reset="reset" @hold="readWidths" />
          <TableRows ref="body" v-model:folded="folded" v-model:opened="opened" v-model:current="current" :columns="shown" :sorted-by="sort?.key" :rows :lines :key-of="keyOf" :selection :all-matching="allMatching" :selectable="!!selectable" :opens :acts="acts()" :tiles="tiles()" :one-stop="!!oneStop"
            :no-total="!!groupTotalsOnly" :loading="!!loading" :loading-rows="loadingRows" :error :on-retry="onRetry" :on-row-click="onRowClick" :row-to="rowTo" :row-attrs="rowAttrs" :row-name="rowName" :drawing="drawn()">
            <template v-for="name in cells()" :key="name" #[name]="scope"><slot :name="name" v-bind="scope" /></template>
            <template v-if="$slots.tile" #tile="scope"><slot name="tile" v-bind="scope" /></template>
            <template v-if="$slots.actions" #actions="scope"><slot name="actions" v-bind="scope" /></template>
            <template v-if="$slots.detail" #detail="scope"><slot name="detail" v-bind="scope" /></template>
            <template v-if="$slots.group" #group="scope"><slot name="group" v-bind="scope" /></template>
            <template v-if="$slots['group-actions']" #group-actions="scope"><slot name="group-actions" v-bind="scope" /></template>
            <template v-if="$slots.empty" #empty><slot name="empty" /></template>
          </TableRows>
        </table>
      </div>
    </div>
    <div v-if="error && lines.length > 0" class="ui-table__stale" role="alert">
      <Icon name="circle-exclamation-point" size="sm" /><p>{{ error }}</p>
      <Button v-if="onRetry" size="sm" :loading="loading" @click="onRetry()">{{ t('ui.retry') }}</Button>
    </div>
    <div v-else-if="stale && lines.length > 0" class="ui-table__stale" data-quiet role="status"><Icon name="clock" size="sm" /><p>{{ stale }}</p></div>
    <CutTip :root="root" row="tr" cell="td, th" text=".ui-table__text, .ui-table-head__name" />
  </div>
</template>

<style scoped src="./Table.css"></style>
