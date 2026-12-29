<script setup lang="ts">
// ListPage recipe (D32): every customer with counted views, search, filters, columns, order and pages, a
// preview beside the list where there is room, ticked rows with what can be done to them, and a new one. The
// per-entity parts live in customers.list.ts; this file composes the blocks.
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive, useLiveConnection, useLiveList, useLivePair, useLiveStatus } from '@/api/vue'
// In a project: import { calls, downloads, live, type CreateCustomer, type Customer, type CustomersFilter, type CustomerStatus } from '@/api/api'
import { calls, downloads, live, type CreateCustomer, type Customer, type CustomersFilter, type CustomerStatus } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Button from '../../ui/Button/Button.vue'
import { useConfirm } from '../../ui/Dialog/confirm'
import Icon from '../../ui/Icon/Icon.vue'
import Menu from '../../ui/Menu/Menu.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../ui/PageHeader/PageHeader.vue'
import DescriptionList from '../../ui/DescriptionList/DescriptionList.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import type { TableKey } from '../../ui/Table/Table.vue'
import { stopOf } from '../../ui/Table/useRowFocus'
import Tabs from '../../ui/Tabs/Tabs.vue'
import { toast } from '../../ui/Toast/toast'
import { useAgentAction } from '../../ui/agent/registry'
import { useColumns } from '../../ui/blocks/ColumnsPicker/columns'
import ColumnsPicker from '../../ui/blocks/ColumnsPicker/ColumnsPicker.vue'
import DetailDrawer from '../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import FacetFilter from '../../ui/blocks/FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FilterDocument } from '../../ui/blocks/FacetFilter/facets'
import { calendarRange, rangeToConditions } from '../../ui/blocks/RangePicker/range'
import { sortTerms, stateOf } from '../../ui/blocks/SearchTable/searchTable'
import SearchTable from '../../ui/blocks/SearchTable/SearchTable.vue'
import type { Walk } from '../../ui/blocks/SearchTable/useWalk'
import { dayOf } from '../../ui/dates'
import { formatAge, formatCountry, formatCurrency, formatDate, formatDateTime, formatNumber } from '../../ui/format'
import { useNow } from '../../ui/now'
import { useShortcuts } from '../../ui/shortcuts'
import { errorText } from '../../ui/submit'
import { together, useUndo } from '../../ui/undo'
import { createCustomer, deleteCustomer, updateCustomer } from './actions'
import { columns, defaultSort, detailRoute, facets, facts, figures, hasDetail, rowActions, statusKeys, statusTone, tabs, type Names } from './customers.list'
import FirstCustomer from './FirstCustomer.vue'
import { messages } from './messages'
import NewCustomer from './NewCustomer.vue'
import { useTicks } from './ticks'

// Global scope merges the folder's messages into the app's, so one t resolves page and ui.* keys.
const { t, locale } = useI18n({ useScope: 'global', messages })
const route = useRoute()
const router = useRouter()
const connection = useLiveConnection()
const pair = useLivePair()
const now = useNow()
const status = useLiveStatus()

// Ids, codes, amounts and times in the words of the reader: the filters, the cells and the preview show these.
const users = useLiveList(live.users)
const names: Names = {
  owner: id => users.items.value.find(user => user.id === id)?.name ?? id,
  country: code => formatCountry(code, locale.value),
  money: value => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 }),
  exact: value => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: Number.isInteger(value) ? 0 : 2 }),
  owed: value => formatCurrency(value, locale.value, 'EUR'),
  age: at => formatAge(at, locale.value, now.value),
  day: at => formatDate(at, locale.value),
}
const figuresOf = figures(t, names)
const factsOf = facts(t, names)
const tabList = computed(() => tabs(t))
const tab = computed(() => tabList.value.find(item => item.value === route.query['tab']) ?? tabList.value[0]!)
// In a view of one status the column would say its name in every row.
const columnChoice = useColumns(() => columns(t).filter(({ key }) => key !== 'status' || !tab.value.status), { storageKey: 'customers.list.columns' })
const facetList = computed(() => facets(t, names))

// The filter: the view is the base, the filters go on top, SearchTable adds the search.
const clauses = ref<FacetClause[]>([])
const search = ref('')
const where = (conditions: unknown[]): FilterDocument => (conditions.length > 0 ? { where: { and: conditions } } : {})
const view = computed(() => (tab.value.status ? [{ field: 'status', op: 'eq', value: tab.value.status }] : []))
const base = computed(() => where(view.value))
const filter = computed(() => toFilterDocument(clauses.value, { base: base.value, facets: facetList.value }) as CustomersFilter)
/** What the filters and the search leave of these. */
const searched = (conditions: unknown[]) => toFilterDocument(clauses.value, { base: where(conditions), search: search.value, facets: facetList.value }) as CustomersFilter

const ticked = (keys: readonly TableKey[]): CustomersFilter => ({ where: { field: 'id', op: 'in', value: keys.map(String) } })

// The counts of the views: one distinct read on status under everything but the view.
const counts = useLive(live['customers.distinct'], () => ({ field: 'status' as const, filter: searched([]) }))
const countOf = (status: CustomerStatus | undefined): number | undefined =>
  counts.error.value ? undefined : counts.data.value?.filter(entry => status === undefined || entry.value === status).reduce((sum, entry) => sum + entry.count, 0)
/** What is worth knowing about all of them, whatever the view leaves: the sentence under the title. */
const today = computed(() => dayOf(now.value))
const sinceTheFirst = (): CustomersFilter => where(rangeToConditions('createdAt', calendarRange('thisMonth', today.value))) as CustomersFilter
// The month goes on while the page stands open, for the count as for its name. Counted by the server: into a list of them the
// runtime puts for a moment whoever was changed here, and one that is handed over is no new one.
const fresh = useLive(live.customersSum, () => ({ filter: sinceTheFirst() }))
const added = computed(() => fresh.data.value?.customers)
const sentence = computed(() => (added.value === undefined ? undefined : t('customers.list.fresh', { month: formatDateTime(now.value, locale.value, { month: 'long' }) }, added.value)))
/** Before the first customer there is nothing to search, to filter or to take away: known once the read has answered for no filter at all. */
const firstUse = ref(false)
watch([counts.data, counts.stale], () => {
  if (!counts.stale.value) firstUse.value = counts.data.value?.length === 0 && clauses.value.length === 0 && search.value === ''
}, { flush: 'post' })
const tabItems = computed(() => tabList.value.map(({ value, label, status }) => ({ value, label, count: countOf(status), to: { query: { ...route.query, tab: status, page: undefined, item: undefined } } })))

// ---- the rows on screen, and the one shown beside them ----
const list = useTemplateRef<ComponentPublicInstance & { walk: Walk<Customer>; /** The rows are still those of the filter before. */ old: boolean }>('list')
const listElement = (): HTMLElement | undefined => list.value?.$el
const customers = shallowRef<Customer[]>([])
const ids = computed(() => customers.value.map(row => row.id))
// It came back: what was refused with it is asked for again, or the numbers would stay away.
watch(customers, () => { for (const read of [counts, fresh, sums]) if (read.error.value) read.retry() })
const open = ref<TableKey | null>(null)
const save = (id: string, key: string, value: string) => connection.value.call(calls.updateCustomer, { id }, { [key]: value })
/** Every row that was on screen: a ticked one may be on another page by now. */
const known = new Map<string, Customer>()
const selected = useTicks(known)

// The server adds up what is in the list, on its later pages too; while some are ticked, those: the foot is about what one is choosing.
const summed = computed(() => (selected.value.length > 0 ? ticked(selected.value) : searched(view.value)))
const sums = useLive(live.customersSum, () => ({ filter: summed.value }))
/** What the sum that came last was asked for. */
const summedFor = ref('')
watch(sums.data, () => { summedFor.value = JSON.stringify(summed.value) }, { flush: 'sync', immediate: true })
/** Never of others than it says: after another filter or tick the one before stands there with its own words, until its own has come and the rows with it. Without a connection none comes, and there is none. */
const foot = computed<{ sum: NonNullable<typeof sums.data.value>; ticked: number } | undefined>((before) => {
  if (sums.error.value) return undefined
  if (sums.data.value && summedFor.value === JSON.stringify(summed.value) && !list.value?.old) return { sum: sums.data.value, ticked: selected.value.length }
  return status.value === 'open' ? before : undefined
})
const owing = computed(() => columnChoice.shown.value.some(({ key }) => key === 'waiting'))
/** What the foot adds up. In two lines the figures have no heads: there (`alone`) it names the one across from it. */
function footText(alone = false): string {
  const n = foot.value?.ticked ?? selected.value.length
  if (!foot.value && status.value !== 'open') return t('customers.list.totalUnknown')
  if (n > 0) return t('customers.list.totalTicked', { n }, n)
  // With all of them on one page the sum is that of the rows over it, and the pager says how many.
  const all = foot.value?.sum.customers ?? 0
  if (alone ? all > 0 : all > customers.value.length) return t(alone ? 'customers.list.waitingOf' : 'customers.list.total', { n: formatNumber(all, locale.value) }, all)
  return t('customers.list.net', { what: t(alone ? 'customers.list.fields.waiting' : 'ui.tableTotal') })
}

type ExportQuery = Parameters<NonNullable<typeof downloads.customers.types>>[0]
const exporting = ref(false)
async function exportCsv(scope: CustomersFilter): Promise<void> {
  exporting.value = true
  // In the order one has put the list in: the largest debt is the first line of the file, too.
  const sort = sortTerms(stateOf(route.query, { sort: defaultSort, size: 0 }).sort)
  try {
    const { blob } = await pair.value.client.download(downloads.customers, { filter: scope, sort, format: 'csv' } as ExportQuery)
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'customers.csv' })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href))
  } catch (failure) {
    toast({ message: t('customers.list.exportFailed'), detail: errorText(failure, t), variant: 'danger' })
  } finally {
    exporting.value = false
  }
}

// To another owner: that can be taken back, so nobody is asked. The server takes back what this change did, not what
// a colleague has done with the record since.
const { change } = useUndo()
async function handOver(keys: readonly TableKey[], owner: string): Promise<void> {
  const rows = keys.map(key => known.get(String(key))).filter(row => row !== undefined && row.owner !== owner) as Customer[]
  const give = ({ id }: Customer, idempotencyKey: string) => connection.value.call(calls.updateCustomer, { id }, { owner }, { idempotencyKey })
  // Who was ticked while it was on its way stays ticked.
  if (rows.length === 0 || await change({ text: t('customers.list.handedOver', { n: rows.length, owner: names.owner(owner) }, rows.length), ...together(rows, give, (_, { undo }) => connection.value.call(calls.undo, {}, { undo })) })) selected.value = selected.value.filter(key => !keys.includes(key))
}

// Deleting is final: the question names what goes, and what of many was refused can be tried again.
const confirm = useConfirm()
/** Ticked on several pages they do not all stand there any more: who goes is said by name, of many the first five. */
const named = (rows: readonly { name?: string | undefined }[]): string => {
  const first = rows.slice(0, rows.length > 6 ? 5 : 6).map(({ name }) => name ?? '')
  return rows.length > first.length ? t('ui.namesMore', { names: first.join(', '), n: formatNumber(rows.length - first.length, locale.value) }) : new Intl.ListFormat(locale.value).format(first)
}
async function remove(rows: readonly { id: string; name?: string | undefined }[]): Promise<void> {
  const left = shallowRef(rows)
  const n = rows.length
  const at = Math.max(0, ids.value.findIndex(id => rows.some(row => row.id === id)))
  // Where some of them were refused, the dialog goes on with those that are left. Where none was, it goes with the words it has.
  const gone = await confirm({
    get title() { return left.value.length === 1 ? t('customers.list.deleteOne', { name: left.value[0]?.name ?? '' }) : t('customers.list.deleteMany', { n: left.value.length }) },
    get text() { return [left.value.length < n && t('customers.list.deletedSome', { n: n - left.value.length, all: n }), left.value.length > 1 && t('customers.list.deleteNames', { names: named(left.value) }), t('customers.list.deleteText', left.value.length)].filter(Boolean).join(' ') },
    get action() { return t('customers.list.deleteAction', { n: left.value.length }, left.value.length) },
    danger: true, call: 'deleteCustomer',
    run: async () => {
      const answers = await Promise.allSettled(left.value.map(({ id }) => connection.value.call(calls.deleteCustomer, { id }, undefined)))
      const rest = left.value.filter((_, index) => answers[index]?.status === 'rejected')
      // Those that are gone are ticked no longer, on whichever page they stood.
      const done = new Set<TableKey>(rows.filter(row => !rest.includes(row)).map(({ id }) => id))
      selected.value = selected.value.filter(key => !done.has(key))
      const refused = answers.find(answer => answer.status === 'rejected')
      if (!refused) return
      left.value = rest
      throw refused.reason
    },
  })
  if (!gone) return
  toast({ message: n === 1 ? t('customers.list.deletedOne', { name: rows[0]?.name ?? '' }) : t('customers.list.deletedMany', { n }), variant: 'success' })
  // The bar over the rows has gone with them, and with it the button that was pressed: on to the row in their place.
  await nextTick()
  const stops = [...(listElement()?.querySelectorAll('[data-key]') ?? [])].map(stopOf)
  if (!document.activeElement?.closest('[data-key]')) stops[Math.min(at, stops.length - 1)]?.focus()
}
const rowMenu = rowActions(t, { remove: row => void remove([row]) })

// A new one: the list ends up on its row. Where a filter or another page keeps it out, the toast leads to it.
const creating = ref(false)
async function showCreated({ id, name }: Customer): Promise<void> {
  const shown = open.value
  // livewire shows it at once in every list, also where the filter does not let it stay: the server knows.
  const { items } = await connection.value.query(live.customers, { filter: searched([...view.value, { field: 'id', op: 'eq', value: id }]), limit: 1 }).catch(() => ({ items: [] }))
  // It comes with the push, first at the end and then in its place: there it has to stand for a moment.
  for (let wait = 0, at = -1, still = 0; items.length > 0 && wait < 20 && still < 3; wait++) {
    await new Promise(done => setTimeout(done, 50))
    still = at === (at = ids.value.indexOf(id)) && at >= 0 ? still + 1 : 0
  }
  const there = items.length > 0 && ids.value.includes(id)
  // Whoever has gone on to another customer meanwhile stays there.
  const here = there && open.value === shown
  if (here && open.value !== null) open.value = id
  await nextTick()
  const row = here && listElement()?.querySelector(`[data-key="${id}"]`)
  if (row) {
    row.scrollIntoView({ block: 'nearest' })
    // Its link, or the row itself where a customer has no page of its own.
    stopOf(row)?.focus({ preventScroll: true })
  }
  toast({ message: t('customers.list.created', { name }), variant: 'success', ...(!here && { action: { label: t('customers.list.actions.open'), run: () => { if (hasDetail) void router.push(detailRoute(id)); else open.value = id } } }) })
}

/** Ticked or not, the page exports all of them, and says how many. */
const inView = computed(() => countOf(tab.value.status) ?? 0)
const headerActions = computed((): PageAction[] => [
  { label: t('customers.list.create'), icon: 'plus', primary: true, action: 'createCustomer', run: () => { creating.value = true } },
  { label: t('customers.list.export', { n: formatNumber(inView.value, locale.value) }, inView.value), icon: 'download', folded: true, loading: exporting.value, run: () => void exportCsv(searched(view.value)) },
])
useShortcuts(() => t('customers.list.title'), () => [
  { keys: '/', label: t('customers.list.searchLabel'), run: () => listElement()?.querySelector<HTMLElement>('input[type="search"]')?.focus() },
  { keys: 'c', label: t('customers.list.create'), run: () => { creating.value = true } },
])
useAgentAction(createCustomer, params => connection.value.call(calls.createCustomer, {}, params as unknown as CreateCustomer))
useAgentAction(updateCustomer, ({ id, ...fields }) => connection.value.call(calls.updateCustomer, { id: String(id) }, fields))
useAgentAction(deleteCustomer, params => connection.value.call(calls.deleteCustomer, { id: String(params['id']) }, undefined))

function onRows(rows: Customer[]): void {
  customers.value = rows
  for (const row of rows) known.set(row.id, row)
}
</script>

<template>
  <Page data-page="customers.list">
    <PageHeader :title="t('customers.list.title')" :subtitle="firstUse ? undefined : sentence" :actions="firstUse ? [] : headerActions">
      <template v-if="fresh.loading.value" #subtitle><Skeleton width="min(16rem, 100%)" /></template>
      <template v-else-if="added" #subtitle><RouterLink :to="{ query: { createdAt: 'thisMonth' } }">{{ sentence }}</RouterLink></template>
      <template v-if="!firstUse" #tabs><Tabs :items="tabItems" :model-value="tab.value" :label="t('customers.list.title')" /></template>
    </PageHeader>

    <FirstCustomer v-if="firstUse" @create="creating = true" />
    <DetailDrawer v-else v-model="open" :walk="list?.walk" :item="list?.walk.row" :target="live['customers.item']" :title="customer => customer.name" :figures="figuresOf" :to="hasDetail ? id => detailRoute(String(id)) : undefined" sync-query>
      <template #list="{ beside, stands }">
        <!-- Beside the list a press on a row shows it there, one step from all that its menu has: the names get the room of the
             menus. Where there is no room for that, a press leads to the customer. -->
        <SearchTable ref="list" v-model:selected="selected" v-model:search="search" :target="live.customers" way="customers" :filter="filter" :columns="columnChoice.shown.value" :order-by="columnChoice.all.value" row-key="id" :default-sort="defaultSort"
          :open="beside || open !== null || !hasDetail ? open : undefined" :row-to="hasDetail ? row => detailRoute(row.id) : undefined" :row-actions="stands ? undefined : rowMenu" :noun="n => t('customers.list.noun', n)" :search-label="t('customers.list.searchLabel')" :caption="t('customers.list.title')" :empty-title="t('customers.list.emptyView')"
          searchable selectable sync-query @update:open="id => (open = id ?? null)" @rows="onRows">
          <template #toolbar><FacetFilter v-model="clauses" :facets="facetList" :distinct="live['customers.distinct']" :base-filter="base" :search="search" sync-query /></template>
          <template #tools><ColumnsPicker :choice="columnChoice" /></template>
          <template #cell-status="{ row }"><span v-if="row.status === 'active'" class="ui-visually-hidden">{{ t(statusKeys.active) }}</span><Badge v-else :variant="statusTone[row.status]" :plain="!statusTone[row.status]">{{ t(statusKeys[row.status]) }}</Badge></template>
          <template #cell-country="{ row }">{{ names.country(row.country) }}</template>
          <template #cell-owner="{ row }">{{ names.owner(row.owner) }}</template>
          <template #cell-activeAt="{ row }"><template v-if="row.lastOrderAt">{{ names.age(row.lastOrderAt) }}</template><span v-else class="none">{{ t('customers.list.noOrder', { age: names.age(row.activeAt) }) }}</span></template>
          <!-- Nothing to pay is an empty cell: a text without letters, for with no text at all the table would write 0. -->
          <template #cell-waiting="{ row }"><span v-if="row.waiting > 0" class="waiting"><span v-if="row.late" class="late">{{ t(row.overdue < row.waiting ? 'customers.list.partlyLate' : 'customers.list.late') }}</span>{{ names.owed(row.waiting) }}<span class="narrow unit">{{ t('customers.list.toPay') }}</span></span><template v-else>{{ '' }}</template></template>
          <template #cell-revenue="{ row }">{{ names.owed(row.revenue) }}</template>
          <template #cell-createdAt="{ row }">{{ names.day(row.createdAt) }}</template>
          <template #total-name><span :class="{ wide: owing }">{{ footText() }}</span><span v-if="owing" class="narrow">{{ footText(true) }}</span></template>
          <template #total-waiting>{{ foot ? names.owed(foot.sum.waiting) : '' }}</template>
          <template #total-revenue>{{ foot ? names.owed(foot.sum.revenue) : '' }}</template>
          <template #bulk="{ selected: keys }">
            <Menu :items="users.items.value.map(user => ({ label: user.name, action: 'updateCustomer', run: () => void handOver(keys, user.id) }))">
              <template #trigger="{ toggle, expanded }"><Button size="sm" v-bind="expanded" @click="toggle"><template #icon><Icon name="user" /></template>{{ t('customers.list.actions.handOver') }}</Button></template>
            </Menu>
            <Button size="sm" :loading="exporting" @click="exportCsv(ticked(keys))"><template #icon><Icon name="download" /></template>{{ t('customers.list.exportSelected') }}</Button>
            <Button size="sm" variant="danger-quiet" data-action="deleteCustomer" @click="remove(keys.map(key => ({ id: String(key), name: known.get(String(key))?.name })))"><template #icon><Icon name="trash" /></template>{{ t('customers.list.actions.delete') }}</Button>
          </template>
        </SearchTable>
      </template>
      <template #status="{ item }"><Badge v-if="item.status !== 'active'" :variant="statusTone[item.status]">{{ t(statusKeys[item.status]) }}</Badge></template>
      <template #default="{ item }"><DescriptionList :items="factsOf(item)" :record="item.id" :of="item.name" :columns="1" :save="(key, value) => save(item.id, key, value)" /></template>
    </DetailDrawer>

    <NewCustomer v-model="creating" @created="showCreated" />
  </Page>
</template>

<style scoped>
/* What is as usual says nothing (`status`) or steps back, so that what somebody has to see is found without reading the column. */
.none { color: var(--ui-muted); }
.narrow { display: none; }
.waiting { display: inline-flex; align-items: baseline; gap: 0.5ch; }
/* In two lines the sum follows its name. */
@container (max-width: 34rem) {
  .wide { display: none; }
  .narrow { display: inline; }
  /* The name of the figure stands behind it, for the column has no head there. */
  .unit { color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
}
.late { font-family: var(--ui-font-sans); font-size: var(--ui-table-text); color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
@container (max-width: 34rem) { .late { font-size: inherit; } }
</style>
