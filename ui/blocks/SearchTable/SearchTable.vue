<script setup lang="ts" generic="Item extends object, Query extends ListQuery">
// SearchTable: the live list of the ListPage recipe (D32) over one livewire list read: the FilterBar with
// search, the page's filters and tools, the Table with order, ticked rows and row menus, and the pager. The
// facet filter is a sibling block; the page passes its document in as `filter`.
// The state logic is in searchTable.ts, the address in useListAddress.ts; this file wires them to useLiveList.
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import type { ListQuery, ListResponse, LiveTarget } from '@/api/runtime'
import { useLiveList, useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import { useFailure } from '../../failure'
import FilterBar from '../../FilterBar/FilterBar.vue'
import { formatNumber } from '../../format'
import Menu, { type MenuItem } from '../../Menu/Menu.vue'
import Pagination from '../../Pagination/Pagination.vue'
import { errorText } from '../../submit'
import Table, { type TableColumn, type TableGroup, type TableKey, type TableSort } from '../../Table/Table.vue'
import { orderWords } from '../../Table/table'
import { stopOf } from '../../Table/useRowFocus'
import { focusVisible } from '../../Tooltip/tooltip'
import { keepWay } from '../../way'
import { composeFilter, cursorWindow, errorKey, givenSize, needsMore, sortTerms } from './searchTable'
import { useListAddress } from './useListAddress'
import { useWalk } from './useWalk'

const props = withDefaults(defineProps<{
  /** The list read, e.g. `live.customers`. */
  target: LiveTarget<Query, ListResponse<Item>>
  /** The page's filter document (FacetFilter's toFilterDocument, tabs); the search is added beside its where. */
  filter?: Query['filter'] | undefined
  /**
   * What it is a list of, where one place shows several: the tab. Never a `:key` for that: the rows of the one before stay until those
   * of the new one are there, with its columns, groups and boxes, and the order begins as `defaultSort` says.
   */
  of?: unknown
  columns: TableColumn[]
  rowKey: keyof Item | ((row: Item) => TableKey)
  defaultSort?: TableSort | undefined
  /** All columns it can be put in order by, where `columns` are only those somebody has chosen: `choice.all.value`. */
  orderBy?: TableColumn[] | undefined
  pageSize?: number | undefined
  /** offset: numbered pages with a total; cursor: previous and next for reads without a total. */
  mode?: 'offset' | 'cursor' | undefined
  selectable?: boolean | undefined
  /** With all rows of the page ticked the bar offers all that match; then `bulk` gets `allMatching` and the filter. */
  selectMatching?: boolean | undefined
  rowActions?: ((row: Item) => MenuItem[]) | undefined
  searchable?: boolean | undefined
  /** Name and placeholder of the search box, e.g. "Search customers". */
  searchLabel?: string | undefined
  /** Order, page, its size and the search stand in the address: a link, Back and the menu change the list. */
  syncQuery?: boolean | undefined
  /** The name the list goes by, `customers`: how it was left is kept for the page of a record, whose RecordNav goes through it. */
  way?: string | undefined
  /** What is listed, for a number: `n => t('customers.noun', n)`, "customers". */
  noun?: ((n: number) => string) | undefined
  /** How many there are, where the page says it over the list already, a tab with its count: so many rows are waited for, and the foot does not say it again. */
  knownTotal?: number | undefined
  /** While nothing narrows the list and it has no rows. */
  emptyTitle?: string | undefined
  caption?: string | undefined
  /** Drops the muted stale line, for a page that shows its own stale notice. */
  hideStale?: boolean | undefined
  /** Bound by `@row-click`; declared so rows only look clickable when someone listens. */
  onRowClick?: ((row: Item) => void) | undefined
  /** These go to the Table as they are: its card explains them. Groups and sums are those of the page. */
  rowTo?: ((row: Item) => RouteLocationRaw) | undefined
  /** What names a row in its box where two read the same: as on Table. */
  rowName?: ((row: Item) => string) | undefined
  groupBy?: keyof Item | ((row: Item) => TableKey) | undefined
  groups?: TableGroup[] | undefined
  groupTotalsOnly?: boolean | undefined
  children?: ((row: Item) => Item[] | undefined) | undefined
  hasDetail?: ((row: Item) => boolean) | undefined
  rowAttrs?: ((row: Item) => Record<string, unknown>) | undefined
  density?: 'compact' | 'comfortable' | undefined
  frameless?: boolean | undefined
  /** The resource's `CountCap`, if it has one: a total above it only says that there are more. */
  countCap?: number | undefined
}>(), { pageSize: 25, mode: 'offset' })

const emit = defineEmits<{ rows: [rows: Item[]]; total: [total: number | null]; clear: [] }>()
const selected = defineModel<TableKey[]>('selected', { default: () => [] })
const search = defineModel<string>('search', { default: '' })
const allMatching = defineModel<boolean>('allMatching', { default: false })
/** The row in the pane beside the list; bound, with null for none yet. */
const current = defineModel<TableKey | null | undefined>('current')
/**
 * The record that is open over the list or beside it, null for none: a press on a row or Enter opens one, and while one is
 * open the arrow keys and a press go to another.
 */
const open = defineModel<TableKey | null | undefined>('open')

const slots = defineSlots<{
  [cell: `cell-${string}`]: (props: { row: Item; value: unknown }) => unknown
  /** `old`: another filter or search is on its way, and the rows are still those of the one before. A sum of the page's own belongs to one of the two. */
  [total: `total-${string}`]: (props: { rows: Item[]; group: TableGroup | undefined; old: boolean }) => unknown
  /** What narrows the list, beside the search. */
  toolbar?: () => unknown
  /** The tools of the view, at the end of the row. */
  tools?: () => unknown
  bulk?: (props: { selected: TableKey[]; allMatching: boolean; filter: Query['filter'] | undefined }) => unknown
  selection?: (props: { selected: TableKey[]; rows: Item[]; words: string }) => unknown
  detail?: (props: { row: Item }) => unknown
  /** The rows are tiles with this on top. */
  tile?: (props: { row: Item }) => unknown
  group?: (props: { group: TableGroup; rows: Item[] }) => unknown
  'group-actions'?: (props: { group: TableGroup; rows: Item[] }) => unknown
  /**
   * `search` and `filters` are what the emptiness belongs to, `clear` takes both away. `stale`: the rows and
   * total on screen are not known to be the current query's (livewire D76).
   */
  empty?: (props: { search: string; filters: readonly string[]; stale: boolean; clear: () => void }) => unknown
}>()

const { t, locale } = useI18n()
const keyOf = (row: Item): TableKey => (typeof props.rowKey === 'function' ? props.rowKey(row) : row[props.rowKey] as TableKey)
const cursor = props.mode === 'cursor'
const address = props.syncQuery ? useListAddress(() => ({ sort: props.defaultSort ?? null, size: props.pageSize })) : undefined

const sort = ref<TableSort | null>(address?.start.sort ?? props.defaultSort ?? null)
if (address?.start.search) search.value = address.start.search

// The box's text reaches the read 200 ms after the last key; Clear and v-model:search at once.
const typed = ref(search.value)
let debounce: ReturnType<typeof setTimeout> | undefined
watch(typed, (text) => {
  clearTimeout(debounce)
  debounce = setTimeout(() => (search.value = text), 200)
})
watch(search, (text) => {
  if (text !== typed.value) typed.value = text
})
onScopeDispose(() => clearTimeout(debounce))
/** Whoever leaves the box has said all of it: a tab he goes to takes the search along. */
function settleSearch({ target }: FocusEvent): void {
  if (!(target instanceof HTMLInputElement) || target.type !== 'search' || typed.value === search.value) return
  clearTimeout(debounce)
  search.value = typed.value
}
function clearSearch() {
  clearTimeout(debounce)
  typed.value = ''
  search.value = ''
}
const bar = ref<InstanceType<typeof FilterBar> | null>(null)
const orders = computed(() => (props.orderBy ?? props.columns).filter(({ sortable }) => sortable).map((column) => ({ ...column, words: orderWords(column, t) })))
/** Everything that narrows the list goes: the search, a text still in the debounce included, the filters, and on `clear` what the page has beside them. */
function clearFilters() {
  clearSearch()
  if (bar.value) bar.value.clear()
  else emit('clear')
}

const list = useLiveList(props.target, {
  filter: composeFilter(props.filter, search.value) as Query['filter'],
  sort: sortTerms(sort.value) as Query['sort'],
  limit: address?.start.size ?? props.pageSize,
  mode: props.mode,
})
const { items, error, page, limit, total, hasMore, retry } = list
if (address && !cursor) page.value = address.start.page
watch(() => composeFilter(props.filter, search.value), (filter) => {
  list.filter.value = filter as Query['filter']
  // Other rows match now than the ones that were chosen.
  allMatching.value = false
})
/**
 * How the rows are laid out. What of it changes with the filter or the tab, as in a view of one status that needs no column for it,
 * comes with its rows: with the press the old rows would jump, and the new ones back.
 */
const layout = computed(() => ({ columns: props.columns, selectable: props.selectable, groupBy: props.groupBy }))
const held = shallowRef<typeof layout.value>()
const laid = computed(() => held.value ?? layout.value)
/** Another list than the one that had no rows: whether this one has any is not known yet. */
const other = ref(false)
function release(): void {
  if (list.stale.value) return
  held.value = undefined
  other.value = false
}
watch([layout, () => JSON.stringify(composeFilter(props.filter, search.value)), () => props.of], ([, question, of], [had, before, was]) => {
  // What the page changes on the way waits as well: its counts come before the rows.
  held.value = (question !== before || of !== was || (held.value && !error.value)) && items.value.length > 0 ? held.value ?? had : undefined
  if (of !== was) {
    other.value = true
    // With an address the link to the tab says it (useListAddress).
    if (!address) sort.value = props.defaultSort ?? null
  }
  void nextTick(release)
})
watch(() => list.stale.value, release)
watch(sort, (value) => (list.sort.value = sortTerms(value) as Query['sort']))

// useLiveList keeps the rows and total of the query before until the new first page arrives,
// and drops them on the connection's end or a new pair (livewire D76, D83).
const status = useLiveStatus()

// Cursor mode: useLiveList tiles pages (load more); previous and next step through the loaded
// tiles and load the next one when stepping past them. ponytail: every visited page stays
// subscribed; drop tiles behind the window if long sessions on huge lists matter.
const size = computed(() => limit.value ?? props.pageSize)
/**
 * How many rows a page has as the server gives them: fewer than were asked for where its `MaximumLimit` is lower. Pages,
 * ranges and the end are counted in it. It is read off the first answer to a size, and then it holds.
 */
const perPage = ref(size.value)
const index = ref(0)
/** The window on the rows of the query before, as long as those are shown. */
const kept = shallowRef<{ at: number; size: number }>()
watch([() => JSON.stringify([list.filter.value, list.sort.value]), size], () => {
  kept.value ??= { at: here.value, size: perPage.value }
  index.value = 0
})
watch(items, () => (kept.value = undefined))
// Until the tile that was asked for has come the window stays on the one before, also when it never comes.
const here = computed(() => kept.value?.at ?? Math.min(index.value, Math.max(0, Math.ceil(items.value.length / perPage.value) - 1)))
const window = computed(() => cursorWindow(items.value, here.value, kept.value?.size ?? perPage.value, hasMore.value))
function next() {
  if (needsMore(items.value.length, here.value, perPage.value) && hasMore.value) list.loadMore()
  index.value = here.value + 1
}

// Null until the first page.
const shownTotal = computed(() => total.value ?? null)
/** All of them, on one page, under a count that stands there already. A search finds fewer, and then the foot says how many. */
const saidAbove = computed<boolean>((before) => (before !== undefined && list.stale.value ? before : props.knownTotal === shownTotal.value && props.knownTotal <= perPage.value))
const rows = computed(() => (cursor ? window.value.rows : items.value))
watch(rows, (value) => emit('rows', value), { immediate: true })

// A ticked row that somebody deleted is no longer ticked: the bar would count it, and what is done with the ticked
// ones would fail for it. Rows that only went to another page or out of the filter stay ticked.
let listed: { query: string; keys: TableKey[]; count: number } | undefined
watch([rows, shownTotal, () => list.stale.value], () => {
  if (list.stale.value || shownTotal.value === null) return
  const now = { query: JSON.stringify([list.filter.value, list.sort.value, limit.value, page.value]), keys: rows.value.map(keyOf), count: shownTotal.value }
  const gone = listed?.query === now.query ? new Set(listed.keys.filter((key) => !now.keys.includes(key))) : new Set<TableKey>()
  if (gone.size > 0 && listed!.count - now.count >= gone.size && selected.value.some((key) => gone.has(key))) selected.value = selected.value.filter((key) => !gone.has(key))
  listed = now
})

let known = false
/** The page whose rows are shown. */
const answered = ref(page.value)
watch([items, total, page, size, () => list.stale.value], ([shown, sum, at, wanted, waits], [, , , before]) => {
  if (before !== undefined && wanted !== before) {
    perPage.value = wanted
    known = false
  }
  if (waits) return
  answered.value = at
  if (known || (cursor ? shown.length === 0 : sum === undefined)) return
  // By cursor the first answer is one page, and it is full where there is more.
  const found = cursor ? (hasMore.value ? Math.min(shown.length, wanted) : undefined) : givenSize({ size: wanted, total: sum!, pages: list.pages.value ?? 1, page: at, shown: shown.length })
  if (found === undefined) return
  known = true
  if (found === wanted) return
  perPage.value = found
  // An address led to a later page, and its rows were asked for from where larger pages would have begun: they are read
  // again as pages of this size.
  if (!cursor && at > 1) limit.value = found
}, { immediate: true })
/** How many rows of the list stand before the first one shown. */
const start = computed(() => (cursor ? here.value : page.value - 1) * perPage.value)

// Another page is read from its first row: when its rows are there the head of the list comes back into
// sight, if it is out of it. The focus stays on the pager, so Enter goes on; with a key it has to stay in sight, too.
const head = ref<HTMLElement | null>(null)
let turned = false
function byKey(): boolean {
  const held = document.activeElement
  return held !== null && root.value?.contains(held) === true && held.closest('.ui-pagination') !== null && focusVisible(held) && !matchMedia('(pointer: coarse)').matches
}
watch([rows, error], () => {
  if (turned && !error.value) head.value?.scrollIntoView({ block: 'nearest' })
  turned = false
}, { flush: 'post' })
function turn(way?: 'previous' | 'next') {
  turned = !byKey()
  if (way === 'next') next()
  // Counted from the rows that are there: what was asked for may still be on its way.
  else if (way) index.value = Math.max(0, here.value - 1)
}
function turnTo(to: number) {
  turn()
  // The one that did not come is asked for again.
  if (to === page.value) retry()
  else page.value = to
}
/** The end of a list that is longer than the server counts, when an empty page behind a full one has shown it. */
const end = ref<number>()
watch(() => JSON.stringify([list.filter.value, list.sort.value, limit.value]), () => (end.value = undefined))
// Where the server stops counting the total is the cap and one more. The page that is not full is the last, and then it is known.
const counted = computed(() => {
  const sum = shownTotal.value ?? 0
  if (props.countCap === undefined || sum <= props.countCap) return { sum, capped: false }
  if (!list.stale.value && rows.value.length > 0 && rows.value.length < perPage.value) return { sum: start.value + rows.value.length, capped: false }
  return end.value === undefined ? { sum: props.countCap, capped: true } : { sum: end.value, capped: false }
})
// Offset mode: an empty page of a list that has rows lies past the last page and is about to step
// back (below); it shows placeholders, not an empty state for a query nobody asked (D101).
const pastEnd = computed(() => !cursor && rows.value.length === 0 && (total.value ?? 0) > 0)
const loading = computed(() => !error.value && (list.loading.value || pastEnd.value || ((cursor || other.value) && rows.value.length === 0 && list.stale.value)))
/** Rows of the query before stand there while the new ones are on their way. */
const reading = computed(() => loading.value || (rows.value.length > 0 && !error.value && status.value === 'open' && list.stale.value))
/** The pager stands on another page than the rows, also while the connection is away and nothing can be read. */
const turning = computed(() => reading.value || (!cursor && !error.value && rows.value.length > 0 && list.stale.value && answered.value !== page.value))
const stale = computed(() => !props.hideStale && status.value !== 'open' && items.value.length > 0)
const { failure } = useFailure(list)
/** Rows from before say why they are old until new ones came, also while it is tried again. */
const wrong = computed(() => error.value ?? (rows.value.length > 0 ? (failure.value as Error | undefined) : undefined))
/** Not there, or not for this person: asking again changes nothing. */
const refused = computed(() => (wrong.value ? errorKey(wrong.value) : undefined))
const sentence = computed(() => (refused.value ? (rows.value.length > 0 ? t(refused.value) : undefined) : wrong.value && errorText(wrong.value, t)))

watch(shownTotal, (value) => emit('total', value), { immediate: true })
// A page whose rows all left (deletes, live changes) steps back to the last page instead of standing
// empty past the end ("Page 5 of 4"). Only a page that is empty: a total under a cap is a lower bound
// (livewire D14), so a page that has rows is never past the end. And only on its own answer, never on
// the rows of the one before (D76).
if (!cursor) {
  let full = 1
  watch([shownTotal, perPage, page, () => items.value.length, () => list.stale.value], ([count, size, at, shown, waits]) => {
    if (shown > 0 && !waits) {
      full = at
      if (start.value + shown > (end.value ?? Infinity)) end.value = undefined
    }
    if (count === null || shown > 0 || waits) return
    // Past a cap the last page that is known is the one before, where somebody came from.
    const cut = counted.value.capped && full === at - 1
    if (cut) end.value = full * size
    const last = cut ? full : Math.max(1, Math.ceil(count / size))
    if (at > last) page.value = last
  })
}

/** What a search found, for those who do not see the rows change. */
const found = computed(() => {
  if (search.value.trim() === '' || list.stale.value || shownTotal.value === null) return ''
  const { sum, capped } = counted.value
  return sum === 0 ? t('ui.emptyQuery', { query: search.value.trim() }) : t('ui.resultCount', { n: capped ? `${sum}+` : sum }, sum)
})

/** By cursor nobody counts pages: which rows these are says where one is, and that others have come. */
const label = computed(() => {
  if (!cursor || rows.value.length === 0) return undefined
  const { sum, capped } = counted.value
  const [from, to] = [start.value + 1, start.value + rows.value.length].map((value) => formatNumber(value, locale.value))
  const span = shownTotal.value === null || capped ? `${from}–${to}` : t('ui.rangeOf', { from: from!, to: to!, total: formatNumber(sum, locale.value) })
  return [span, props.noun?.(sum || rows.value.length)].filter(Boolean).join(' ')
})

address?.keep({ sort, search, page: cursor ? undefined : page, size: computed({ get: () => perPage.value, set: (value) => (limit.value = value) }) })

// How the list stands, for the page of a record.
if (props.way) {
  const route = useRoute()
  const { path } = route
  watch([rows, shownTotal, () => list.stale.value, () => route.fullPath], () => {
    // On the way out the address is that of the next page already.
    if (list.stale.value || error.value || route.path !== path) return
    keepWay(props.way!, {
      address: route.fullPath, ids: rows.value.map((row) => String(keyOf(row))), before: start.value, total: shownTotal.value, size: perPage.value,
      query: { ...(list.filter.value !== undefined && { filter: list.filter.value }), ...(list.sort.value?.length && { sort: list.sort.value }) },
    })
  }, { flush: 'post', immediate: true })
}

/** What the rows on screen, or their absence, belong to: while another query loads the words of the empty list stay those of the last one. */
const question = (): string => JSON.stringify(list.filter.value)
const asked = shallowRef<{ search: string; filters: readonly string[]; question: string }>({ search: search.value.trim(), filters: [], question: question() })
watch([search, () => bar.value?.words, () => list.stale.value], () => {
  if (!list.stale.value) asked.value = { search: search.value.trim(), filters: bar.value?.words ?? [], question: question() }
}, { flush: 'post' })
const old = computed(() => list.stale.value && asked.value.question !== question())
const narrowed = computed(() => asked.value.search !== '' || asked.value.filters.length > 0)

const root = ref<HTMLElement | null>(null)
const walk = useWalk<Item>({
  open, keyOf,
  rows: () => rows.value,
  settled: () => !list.stale.value,
  query: () => JSON.stringify([list.filter.value, list.sort.value]),
  start: () => start.value,
  size: () => perPage.value,
  total: () => shownTotal.value ?? undefined,
  more: () => cursor && window.value.hasNext,
  turnTo: (to) => {
    if (!cursor) page.value = to + 1
    else if (to > here.value) next()
    else index.value = to
  },
  failed: () => error.value !== undefined,
  retry: () => retry(),
  line: (key) => root.value?.querySelector<HTMLElement>(`[data-key="${CSS.escape(String(key))}"]`) ?? null,
})
defineExpose({ clearSearch, clearFilters, walk, loading, old })
/** The box somebody left for the rows before those of what is written in it were there. */
let leaving: HTMLInputElement | undefined
watch(typed, () => (leaving = undefined))
const firstStop = (): HTMLElement | null | undefined => [...(root.value?.querySelectorAll('[data-line]') ?? [])].map(stopOf).find((each) => each !== null)
/** As with the arrow keys from row to row, what is current goes along: a key of the page would mean another row than Enter. */
function toFirst(): void {
  const stop = firstStop()
  stop?.focus()
  const key = stop?.closest<HTMLElement>('[data-key]')?.dataset['key']
  const row = marked.value == null ? undefined : rows.value.find((each) => String(keyOf(each)) === key)
  if (row !== undefined) marked.value = keyOf(row)
}
/** From the search down to the first row it found: the hand stays on the keys. Never to a row of the search before. */
async function goToRows(event: KeyboardEvent): Promise<void> {
  const box = event.target
  if (!(box instanceof HTMLInputElement) || box.type !== 'search' || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const ahead = typed.value !== search.value
  if (ahead || old.value || firstStop()) event.preventDefault()
  if (ahead) {
    clearTimeout(debounce)
    search.value = typed.value
    await nextTick()
  }
  if (old.value) leaving = box
  else toFirst()
}
watch(old, () => {
  if (old.value || !leaving) return
  if (document.activeElement === leaving) toFirst()
  leaving = undefined
}, { flush: 'post' })
/**
 * With `open` a press opens; the open row is the current one, and with it the arrow keys lead from one to the next. Where the
 * name of a row is a link to its page, Enter and a second press follow it.
 */
const marked = computed({
  get: () => (open.value === undefined ? current.value : open.value ?? (props.rowTo ? null : undefined)),
  set: (key) => (open.value === undefined ? (current.value = key) : (open.value = key ?? null)),
})
const pressed = computed(() => (open.value === undefined || props.rowTo ? props.onRowClick : (row: Item) => {
  open.value = keyOf(row)
  props.onRowClick?.(row)
}))
/**
 * A plain press on the name does what one beside it does: nobody sees where the name ends. It stays a link: with a key held, with
 * the middle button and with Enter it leads to the page.
 */
function onName(event: MouseEvent): void {
  if (open.value === undefined || !props.rowTo || event.detail === 0 || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const row = (event.target as Element).closest('a[data-stop]')?.closest('[data-line]')
  if (!row) return
  event.preventDefault()
  event.stopPropagation()
  row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: event.detail }))
}

const slotsOf = <Kind extends 'cell' | 'total'>(kind: Kind) => Object.keys(slots).filter((name): name is `${Kind}-${string}` => name.startsWith(`${kind}-`))
const nameOf = (row: Item) => props.rowName?.(row) || String((row as Record<string, unknown>)[props.columns[0]?.key ?? ''] ?? '')
</script>

<template>
  <div ref="root" class="ui-search-table" @focusout="settleSearch" @keydown.down="goToRows" @click.capture="onName">
    <span ref="head" class="ui-search-table__head" />
    <p v-if="searchable" class="ui-visually-hidden" role="status">{{ found }}</p>
    <Table v-model:sort="sort" v-model:selected="selected" v-model:all-matching="allMatching" v-model:current="marked" :columns="laid.columns" :rows="rows" :row-key="rowKey" :selectable="laid.selectable" one-stop
      :phone-bar="!(searchable || $slots.toolbar || $slots.tools)" :loading="reading" :loading-rows="Math.max(1, Math.min(size, knownTotal ?? size))" :error="sentence" :on-retry="refused ? undefined : retry" :stale="stale ? t('ui.stale') : undefined" :caption="caption" :on-row-click="pressed" :row-to="rowTo" :row-name="rowName"
      :matching="selectMatching && !old && shownTotal !== null ? counted.sum : undefined" :capped="counted.capped" :group-by="laid.groupBy" :groups="groups" :group-totals-only="groupTotalsOnly" :children="children" :has-detail="hasDetail" :row-attrs="rowAttrs" :density="density" :frameless="frameless">
      <template v-if="searchable || $slots.toolbar || $slots.tools" #toolbar>
        <FilterBar ref="bar" v-model:search="typed" v-model:order="sort" :searchable="searchable" :search-label="searchLabel" :order-by="orders" :total="error || counted.capped ? null : shownTotal" :noun="noun?.(shownTotal ?? 0)" :old="reading" @clear="emit('clear')">
          <template v-if="$slots.toolbar" #default><slot name="toolbar" /></template>
          <template v-if="$slots.tools" #end><slot name="tools" /></template>
        </FilterBar>
      </template>
      <template v-for="name in slotsOf('cell')" :key="name" #[name]="scope"><slot :name="name" v-bind="scope" /></template>
      <template v-for="name in slotsOf('total')" :key="name" #[name]="scope"><slot :name="name" v-bind="scope" :old="old" /></template>
      <template v-if="$slots.tile" #tile="scope"><slot name="tile" v-bind="scope" /></template>
      <template v-if="rowActions" #actions="{ row }"><Menu :items="rowActions(row)" :label="t('ui.actionsFor', { row: nameOf(row) })" /></template>
      <template v-if="$slots.bulk" #bulk="scope"><slot name="bulk" v-bind="scope" :filter="list.filter.value" /></template>
      <template v-if="$slots.selection" #selection="scope"><slot name="selection" v-bind="scope" /></template>
      <template v-if="$slots.detail" #detail="scope"><slot name="detail" v-bind="scope" /></template>
      <template v-if="$slots.group" #group="scope"><slot name="group" v-bind="scope" /></template>
      <template v-if="$slots['group-actions']" #group-actions="scope"><slot name="group-actions" v-bind="scope" /></template>
      <template #empty>
        <EmptyState v-if="refused" :kind="refused === 'ui.forbidden' ? 'no-access' : 'not-found'" />
        <slot v-else name="empty" :search="asked.search" :filters="asked.filters" :stale="list.stale.value" :clear="clearFilters">
          <EmptyState v-if="narrowed" :query="asked.search" :filters="asked.filters">
            <template #action><Button @click="clearFilters">{{ t(asked.filters.length === 0 ? 'ui.clearSearch' : asked.search ? 'ui.clearBoth' : 'ui.clearFilters') }}</Button></template>
          </EmptyState>
          <EmptyState v-else :title="emptyTitle ?? t('ui.noResults')" />
        </slot>
      </template>
    </Table>
    <Pagination v-if="cursor && !(error && rows.length === 0)" mode="cursor" :label="label" :has-previous="window.hasPrevious" :has-next="window.hasNext && !error" :loading="reading" @previous="turn('previous')" @next="turn('next')" />
    <Pagination v-else-if="!cursor && (shownTotal ?? 0) > 0 && !(error && rows.length === 0) && !saidAbove" :page="page" :page-size="perPage" :total="counted.sum" :capped="counted.capped" :noun="noun?.(counted.sum)" :loading="turning" :error="error !== undefined" @update:page="turnTo" @update:page-size="(value) => (limit = value)" />
  </div>
</template>

<style scoped>
.ui-search-table { position: relative; display: flex; flex-direction: column; gap: var(--ui-space-3); min-width: 0; }
.ui-search-table__head { position: absolute; inset-block-start: 0; }
/* Table prints no toolbar; this one says what the rows were searched and filtered for (FilterBar.vue). */
@media print { .ui-search-table > :deep(.ui-table > .ui-table__toolbar:has(.ui-filter-chip, .ui-filter-bar__search :not(:placeholder-shown):read-write)) { display: block; } }
</style>
