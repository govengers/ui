<script setup lang="ts" generic="Item extends object, Query extends ListQuery">
// SearchTable: the live list of the ListPage recipe (D32) over one livewire list read: search,
// a toolbar and chip slot for the page's filter kit, the Table with sort, selection and row
// menus, and the pager. The facet filter is a sibling block; the page passes its document in as `filter`.
// The state logic is in searchTable.ts, the address in useListAddress.ts; this file wires them to useLiveList.
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import type { ListQuery, ListResponse, LiveTarget } from '@/api/runtime'
import { useLiveList, useLiveStatus } from '@/api/vue'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import Menu, { type MenuItem } from '../../Menu/Menu.vue'
import Pagination from '../../Pagination/Pagination.vue'
import Table, { type TableColumn, type TableGroup, type TableKey, type TableSort } from '../../Table/Table.vue'
import { composeFilter, cursorWindow, errorKey, needsMore, sortTerms } from './searchTable'
import { useListAddress } from './useListAddress'

const props = withDefaults(defineProps<{
  /** The list read, e.g. `live.customers`. */
  target: LiveTarget<Query, ListResponse<Item>>
  /** The page's filter document (FacetFilter's toFilterDocument, tabs); the search is added beside its where. */
  filter?: Query['filter'] | undefined
  columns: TableColumn[]
  rowKey: keyof Item | ((row: Item) => TableKey)
  defaultSort?: TableSort | undefined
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
  /** Sort, page and search stand in the address: a link, Back and the menu change the list. */
  syncQuery?: boolean | undefined
  emptyTitle?: string | undefined
  caption?: string | undefined
  /** Drops the muted stale line, for a page that shows its own stale notice. */
  hideStale?: boolean | undefined
  /** Bound by `@row-click`; declared so rows only look clickable when someone listens. */
  onRowClick?: ((row: Item) => void) | undefined
  /** These go to the Table as they are: its card explains them. Groups and sums are those of the page. */
  rowTo?: ((row: Item) => RouteLocationRaw) | undefined
  groupBy?: keyof Item | ((row: Item) => TableKey) | undefined
  groups?: TableGroup[] | undefined
  groupTotalsOnly?: boolean | undefined
  children?: ((row: Item) => Item[] | undefined) | undefined
  hasDetail?: ((row: Item) => boolean) | undefined
  density?: 'compact' | 'comfortable' | undefined
  frameless?: boolean | undefined
}>(), { pageSize: 25, mode: 'offset' })

const emit = defineEmits<{ rows: [rows: Item[]]; total: [total: number | null] }>()
const selected = defineModel<TableKey[]>('selected', { default: () => [] })
const search = defineModel<string>('search', { default: '' })
const allMatching = defineModel<boolean>('allMatching', { default: false })
/** The row in the pane beside the list; bound, with null for none yet. */
const current = defineModel<TableKey | null>('current')

const slots = defineSlots<{
  [cell: `cell-${string}`]: (props: { row: Item; value: unknown }) => unknown
  [total: `total-${string}`]: (props: { rows: Item[]; group: TableGroup | undefined }) => unknown
  toolbar?: () => unknown
  chips?: () => unknown
  bulk?: (props: { selected: TableKey[]; allMatching: boolean; filter: Query['filter'] | undefined }) => unknown
  selection?: (props: { selected: TableKey[]; rows: Item[]; words: string }) => unknown
  detail?: (props: { row: Item }) => unknown
  group?: (props: { group: TableGroup; rows: Item[] }) => unknown
  'group-actions'?: (props: { group: TableGroup; rows: Item[] }) => unknown
  /** `stale`: the rows and total on screen are not known to be the current query's (livewire D76). */
  empty?: (props: { search: string; stale: boolean }) => unknown
}>()

const { t } = useI18n()
const cursor = props.mode === 'cursor'
const address = props.syncQuery ? useListAddress() : undefined
const fromUrl = address?.start ?? {}

const sort = ref<TableSort | null>(fromUrl.sort ?? props.defaultSort ?? null)
if (fromUrl.search !== undefined) search.value = fromUrl.search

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
function clearSearch() {
  clearTimeout(debounce)
  typed.value = ''
  search.value = ''
}
// A page that clears its filters clears the search through this, so text still in the debounce goes too.
defineExpose({ clearSearch })

const list = useLiveList(props.target, {
  filter: composeFilter(props.filter, search.value) as Query['filter'],
  sort: sortTerms(sort.value) as Query['sort'],
  limit: props.pageSize,
  mode: props.mode,
})
const { items, error, page, limit, total, hasMore, retry } = list
if (fromUrl.page !== undefined && !cursor) page.value = fromUrl.page
watch(() => composeFilter(props.filter, search.value), (filter) => {
  list.filter.value = filter as Query['filter']
  // Other rows match now than the ones that were chosen.
  allMatching.value = false
})
watch(sort, (value) => (list.sort.value = sortTerms(value) as Query['sort']))

// useLiveList keeps the rows and total of the query before until the new first page arrives,
// and drops them on the connection's end or a new pair (livewire D76, D83).
const status = useLiveStatus()

// Cursor mode: useLiveList tiles pages (load more); previous and next step through the loaded
// tiles and load the next one when stepping past them. ponytail: every visited page stays
// subscribed; drop tiles behind the window if long sessions on huge lists matter.
const size = computed(() => limit.value ?? props.pageSize)
const index = ref(0)
watch(() => JSON.stringify([list.filter.value, list.sort.value, limit.value]), () => (index.value = 0))
const window = computed(() => cursorWindow(items.value, index.value, size.value, hasMore.value))
function next() {
  if (needsMore(items.value.length, index.value, size.value) && hasMore.value) list.loadMore()
  index.value++
}

const rows = computed(() => (cursor ? window.value.rows : items.value))
watch(rows, (value) => emit('rows', value), { immediate: true })

// Another page is read from its first row: when its rows are there the head of the list comes back into
// sight, if it is out of it. The focus stays on the pager, so Enter goes on.
const head = ref<HTMLElement | null>(null)
let turned = false
watch([rows, error], () => {
  if (turned && !error.value) head.value?.scrollIntoView({ block: 'nearest' })
  turned = false
}, { flush: 'post' })
function turn(way?: 'previous' | 'next') {
  turned = true
  if (way === 'next') next()
  else if (way) index.value--
}
// Offset mode: an empty page of a list that has rows lies past the last page and is about to step
// back (below); it shows placeholders, not an empty state for a query nobody asked (D101).
const pastEnd = computed(() => !cursor && rows.value.length === 0 && (total.value ?? 0) > 0)
const loading = computed(() => !error.value && (list.loading.value || pastEnd.value || (cursor && rows.value.length === 0 && list.stale.value)))
/** Rows of the query before stand there while the new ones are on their way. */
const reading = computed(() => loading.value || (rows.value.length > 0 && !error.value && status.value === 'open' && list.stale.value))
const stale = computed(() => !props.hideStale && status.value !== 'open' && items.value.length > 0)
/** Not there, or not for this person: asking again changes nothing. */
const refused = computed(() => (error.value ? errorKey(error.value) : undefined))
const errorText = computed(() => (refused.value ? (rows.value.length > 0 ? t(refused.value) : undefined) : error.value?.message))

// Null until the first page.
const shownTotal = computed(() => total.value ?? null)
watch(shownTotal, (value) => emit('total', value), { immediate: true })
// A page whose rows all left (deletes, live changes) steps back to the last page instead of standing
// empty past the end ("Page 5 of 4"). Only a page that is empty: a total under a cap is a lower bound
// (livewire D14), so a page that has rows is never past the end. A query that still loads shows the
// rows before it (D76) or has no total yet, so this never acts on an old answer.
if (!cursor) {
  watch([shownTotal, size, page, () => items.value.length], ([count, perPage, at, shown]) => {
    if (count === null || shown > 0) return
    const last = Math.max(1, Math.ceil(count / perPage))
    if (at > last) page.value = last
  })
}

/** What a search found, for those who do not see the rows change. */
const found = computed(() => {
  if (search.value.trim() === '' || list.stale.value || shownTotal.value === null) return ''
  return shownTotal.value === 0 ? t('ui.emptyQuery', { query: search.value.trim() }) : t('ui.resultCount', { n: shownTotal.value }, shownTotal.value)
})

address?.keep({ sort, search, page: cursor ? undefined : page }, () => props.defaultSort ?? null)

const cellSlots = () => Object.keys(slots).filter((name): name is `cell-${string}` => /^(cell|total)-/.test(name))
const nameOf = (row: Item) => String((row as Record<string, unknown>)[props.columns[0]?.key ?? ''] ?? '')
</script>

<template>
  <div class="ui-search-table">
    <span ref="head" class="ui-search-table__head" />
    <p v-if="searchable" class="ui-visually-hidden" role="status">{{ found }}</p>
    <Table v-model:sort="sort" v-model:selected="selected" v-model:all-matching="allMatching" v-model:current="current" :columns="columns" :rows="rows" :row-key="rowKey" :selectable="selectable" one-stop
      :loading="reading" :loading-rows="size" :error="errorText" :on-retry="refused ? undefined : retry" :stale="stale ? t('ui.stale') : undefined" :caption="caption" :on-row-click="onRowClick" :row-to="rowTo"
      :matching="selectMatching ? shownTotal ?? undefined : undefined" :group-by="groupBy" :groups="groups" :group-totals-only="groupTotalsOnly" :children="children" :has-detail="hasDetail" :density="density" :frameless="frameless">
      <template v-if="searchable || $slots.toolbar || $slots.chips" #toolbar>
        <div class="ui-search-table__toolbar">
          <Input v-if="searchable" v-model="typed" type="search" name="search" class="ui-search-table__search" :placeholder="searchLabel ?? t('ui.search')"
            :aria-label="searchLabel ?? t('ui.search')">
            <template #prefix><Icon name="search" /></template>
          </Input>
          <slot name="toolbar" />
        </div>
        <slot name="chips" />
      </template>
      <template v-for="name in cellSlots()" :key="name" #[name]="scope"><slot :name="name" v-bind="scope" /></template>
      <template v-if="rowActions" #actions="{ row }"><Menu :items="rowActions(row)" :label="t('ui.actionsFor', { row: nameOf(row) })" /></template>
      <template v-if="$slots.bulk" #bulk="scope"><slot name="bulk" v-bind="scope" :filter="list.filter.value" /></template>
      <template v-if="$slots.selection" #selection="scope"><slot name="selection" v-bind="scope" /></template>
      <template v-if="$slots.detail" #detail="scope"><slot name="detail" v-bind="scope" /></template>
      <template v-if="$slots.group" #group="scope"><slot name="group" v-bind="scope" /></template>
      <template v-if="$slots['group-actions']" #group-actions="scope"><slot name="group-actions" v-bind="scope" /></template>
      <template #empty>
        <EmptyState v-if="refused" :kind="refused === 'ui.forbidden' ? 'no-access' : 'not-found'" />
        <slot v-else name="empty" :search="search" :stale="list.stale.value">
          <EmptyState :title="search ? undefined : emptyTitle" :query="search">
            <template v-if="search" #action><Button @click="clearSearch">{{ t('ui.clearSearch') }}</Button></template>
          </EmptyState>
        </slot>
      </template>
    </Table>
    <Pagination v-if="cursor && !(error && rows.length === 0)" mode="cursor" :has-previous="window.hasPrevious" :has-next="window.hasNext" :loading="reading" @previous="turn('previous')" @next="turn('next')" />
    <Pagination v-else-if="!cursor && (shownTotal ?? 0) > 0 && !(error && rows.length === 0)" v-model:page="page" :page-size="size" :total="shownTotal ?? 0" :loading="reading" @update:page="turn()" @update:page-size="(value) => (limit = value)" />
  </div>
</template>

<style scoped>
.ui-search-table { position: relative; display: flex; flex-direction: column; gap: var(--ui-space-3); min-width: 0; }
.ui-search-table__head { position: absolute; inset-block-start: 0; }
.ui-search-table__toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
.ui-search-table__search { flex: 1 1 16rem; max-width: 24rem; }
</style>
