<script setup lang="ts">
// ListPage recipe (D32): every customer with counted views, search, filters, columns, order and pages, a
// preview beside the list where there is room, ticked rows with what can be done to them, and a new one. The
// per-entity parts live in customers.list.ts; this file composes the blocks.
import { computed, nextTick, ref, shallowRef, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive, useLiveConnection, useLiveList, useLivePair } from '@/api/vue'
// In a project: import { calls, downloads, live, type CreateCustomer, type Customer, type CustomersFilter, type CustomerStatus } from '@/api/api'
import { calls, downloads, live, type CreateCustomer, type Customer, type CustomersFilter, type CustomerStatus } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Button from '../../ui/Button/Button.vue'
import { useConfirm } from '../../ui/Dialog/confirm'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Icon from '../../ui/Icon/Icon.vue'
import Menu from '../../ui/Menu/Menu.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../ui/PageHeader/PageHeader.vue'
import DescriptionList from '../../ui/DescriptionList/DescriptionList.vue'
import type { TableKey } from '../../ui/Table/Table.vue'
import Tabs from '../../ui/Tabs/Tabs.vue'
import { toast } from '../../ui/Toast/toast'
import { useAgentAction } from '../../ui/agent/registry'
import { useColumns } from '../../ui/blocks/ColumnsPicker/columns'
import ColumnsPicker from '../../ui/blocks/ColumnsPicker/ColumnsPicker.vue'
import DetailDrawer from '../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import FacetFilter from '../../ui/blocks/FacetFilter/FacetFilter.vue'
import { toFilterDocument, type FacetClause, type FilterDocument } from '../../ui/blocks/FacetFilter/facets'
import SearchTable from '../../ui/blocks/SearchTable/SearchTable.vue'
import type { Walk } from '../../ui/blocks/SearchTable/useWalk'
import { formatAge, formatCountry, formatCurrency, formatDate } from '../../ui/format'
import { useNow } from '../../ui/now'
import { useShortcuts } from '../../ui/shortcuts'
import { together, useUndo } from '../../ui/undo'
import { createCustomer, deleteCustomer } from './actions'
import { columns, defaultSort, detailRoute, facets, facts, figures, rowActions, statusKeys, statusTone, tabs, type Names } from './customers.list'
import { messages } from './messages'
import NewCustomer from './NewCustomer.vue'

// Global scope merges the folder's messages into the app's, so one t resolves page and ui.* keys.
const { t, locale } = useI18n({ useScope: 'global', messages })
const route = useRoute()
const router = useRouter()
const connection = useLiveConnection()
const pair = useLivePair()
const now = useNow()

// Ids, codes, amounts and times in the words of the reader: the filters, the cells and the preview show these.
const users = useLiveList(live.users)
const names: Names = {
  owner: id => users.items.value.find(user => user.id === id)?.name ?? id,
  country: code => formatCountry(code, locale.value),
  money: value => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 }),
  age: at => formatAge(at, locale.value, now.value),
  day: at => formatDate(at, locale.value),
}
const figuresOf = figures(t, names)
const factsOf = facts(t, names)
const columnChoice = useColumns(() => columns(t), { storageKey: 'customers.list.columns' })
const facetList = computed(() => facets(t, names))

// The filter: the view is the base, the filters go on top, SearchTable adds the search.
const clauses = ref<FacetClause[]>([])
const search = ref('')
const tabList = computed(() => tabs(t))
const tab = computed(() => tabList.value.find(item => item.value === route.query['tab']) ?? tabList.value[0]!)
const where = (conditions: unknown[]): FilterDocument => (conditions.length > 0 ? { where: { and: conditions } } : {})
const view = computed(() => (tab.value.status ? [{ field: 'status', op: 'eq', value: tab.value.status }] : []))
const base = computed(() => where(view.value))
const filter = computed(() => toFilterDocument(clauses.value, { base: base.value, facets: facetList.value }) as CustomersFilter)
/** What the filters and the search leave of these. */
const searched = (conditions: unknown[]) => toFilterDocument(clauses.value, { base: where(conditions), search: search.value, facets: facetList.value }) as CustomersFilter

// The counts of the views: one distinct read on status under everything but the view.
const counts = useLive(live['customers.distinct'], () => ({ field: 'status' as const, filter: searched([]) }))
const countOf = (status: CustomerStatus | undefined): number | undefined =>
  counts.data.value?.filter(entry => status === undefined || entry.value === status).reduce((sum, entry) => sum + entry.count, 0)
const tabItems = computed(() => tabList.value.map(({ value, label, status }) => ({ value, label, count: countOf(status), to: { query: { ...route.query, tab: status, page: undefined, item: undefined } } })))

// ---- the rows on screen, and the one shown beside them ----
const list = useTemplateRef<ComponentPublicInstance & { walk: Walk<Customer> }>('list')
const listElement = (): HTMLElement | undefined => list.value?.$el
const customers = shallowRef<Customer[]>([])
const ids = computed(() => customers.value.map(row => row.id))
const open = ref<TableKey | null>(null)
const save = (id: string, key: string, value: string) => connection.value.call(calls.updateCustomer, { id }, { [key]: value })
const selected = ref<TableKey[]>([])

/** What an empty list says; while another query is on its way that is still what was said before. */
let said: 'narrowed' | 'view' | 'first' = 'view'
const emptyOf = (narrowed: boolean, stale: boolean): typeof said => (stale ? said : (said = narrowed ? 'narrowed' : tab.value.status ? 'view' : 'first'))

const exporting = ref(false)
async function exportCsv(scope: CustomersFilter): Promise<void> {
  exporting.value = true
  try {
    const { blob } = await pair.value.client.download(downloads.customers, { filter: scope, format: 'csv' })
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'customers.csv' })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href))
  } catch (failure) {
    toast({ message: t('customers.list.exportFailed'), detail: (failure as Error).message, variant: 'danger' })
  } finally {
    exporting.value = false
  }
}

// To another owner: that can be taken back, so nobody is asked.
const { change } = useUndo()
/** Every row that was on screen: a ticked one may be on another page by now. */
const known = new Map<string, Customer>()
async function handOver(keys: readonly TableKey[], owner: string): Promise<void> {
  const rows = keys.map(key => known.get(String(key))).filter(row => row !== undefined && row.owner !== owner) as Customer[]
  const give = (id: string, to: string) => connection.value.call(calls.updateCustomer, { id }, { owner: to })
  if (rows.length === 0 || await change({ text: t('customers.list.handedOver', { n: rows.length, owner: names.owner(owner) }, rows.length), ...together(rows, row => give(row.id, owner), row => give(row.id, row.owner)) })) selected.value = []
}

// Deleting is final: the question names what goes, and what of many was refused can be tried again.
const confirm = useConfirm()
async function remove(rows: readonly { id: string; name?: string | undefined }[]): Promise<void> {
  let left = rows.map(({ id }) => id)
  const n = left.length
  const at = Math.max(0, ids.value.findIndex(id => left.includes(id)))
  const gone = await confirm({
    title: n === 1 ? t('customers.list.deleteOne', { name: rows[0]?.name ?? '' }) : t('customers.list.deleteMany', { n }),
    text: t('customers.list.deleteText', n), action: t('customers.list.deleteAction', { n }, n), danger: true, call: 'deleteCustomer',
    run: async () => {
      const answers = await Promise.allSettled(left.map(id => connection.value.call(calls.deleteCustomer, { id }, undefined)))
      left = left.filter((_, index) => answers[index]?.status === 'rejected')
      const refused = answers.find(answer => answer.status === 'rejected')
      if (refused) throw refused.reason
    },
  })
  if (!gone) return
  toast({ message: n === 1 ? t('customers.list.deletedOne', { name: rows[0]?.name ?? '' }) : t('customers.list.deletedMany', { n }), variant: 'success' })
  // The bar over the rows has gone with them, and with it the button that was pressed: on to the row in their place.
  await nextTick()
  const stops = [...(listElement()?.querySelectorAll<HTMLElement>('[data-key] [data-stop]') ?? [])]
  if (!document.activeElement?.closest('[data-key]')) stops[Math.min(at, stops.length - 1)]?.focus()
}
const rowMenu = rowActions(t, { remove: row => void remove([row]) })

// A new one: the list ends up on its row. Where a filter or another page keeps it out, the toast leads to it.
const creating = ref(false)
async function showCreated({ id, name }: Customer): Promise<void> {
  // livewire shows it at once in every list, also where the filter does not let it stay: the server knows.
  const { items } = await connection.value.query(live.customers, { filter: searched([...view.value, { field: 'id', op: 'eq', value: id }]), limit: 1 }).catch(() => ({ items: [] }))
  const row = () => listElement()?.querySelector<HTMLElement>(`[data-key="${id}"] a`)
  // It comes with the push, first at the end and then in its place: there it has to stand for a moment.
  for (let wait = 0, at = -1, still = 0; items.length > 0 && wait < 20 && still < 3; wait++) {
    await new Promise(done => setTimeout(done, 50))
    still = at === (at = ids.value.indexOf(id)) && at >= 0 ? still + 1 : 0
  }
  const there = items.length > 0 && ids.value.includes(id)
  if (there && open.value !== null) open.value = id
  await nextTick()
  if (there) row()?.scrollIntoView({ block: 'nearest' })
  if (there) row()?.focus({ preventScroll: true })
  toast({ message: t('customers.list.created', { name }), variant: 'success', ...(!there && { action: { label: t('customers.list.actions.open'), run: () => void router.push(detailRoute(id)) } }) })
}

const headerActions = computed((): PageAction[] => [
  { label: t('customers.list.create'), icon: 'plus', primary: true, action: 'createCustomer', run: () => { creating.value = true } },
  { label: t('customers.list.export'), icon: 'download', loading: exporting.value, run: () => void exportCsv(searched(view.value)) },
])
useShortcuts(() => t('customers.list.title'), () => [
  { keys: '/', label: t('customers.list.searchLabel'), run: () => listElement()?.querySelector<HTMLElement>('input[type="search"]')?.focus() },
  { keys: 'c', label: t('customers.list.create'), run: () => { creating.value = true } },
])
useAgentAction(createCustomer, params => connection.value.call(calls.createCustomer, {}, params as unknown as CreateCustomer))
useAgentAction(deleteCustomer, params => connection.value.call(calls.deleteCustomer, { id: String(params['id']) }, undefined))

function onRows(rows: Customer[]): void {
  customers.value = rows
  for (const row of rows) known.set(row.id, row)
}
</script>

<template>
  <Page data-page="customers.list">
    <PageHeader :title="t('customers.list.title')" :actions="headerActions">
      <template #tabs><Tabs :items="tabItems" :model-value="tab.value" :label="t('customers.list.title')" /></template>
    </PageHeader>

    <DetailDrawer v-model="open" :walk="list?.walk" :item="list?.walk.row" :title="customer => customer.name" :figures="figuresOf" :to="id => detailRoute(String(id))" sync-query>
      <template #list="{ beside }">
        <!-- Beside the list a press on a row shows it there. Where there is no room for that, it leads to the customer. -->
        <SearchTable ref="list" v-model:selected="selected" v-model:search="search" :target="live.customers" way="customers" :filter="filter" :columns="columnChoice.shown.value" row-key="id" :default-sort="defaultSort"
          :open="beside || open !== null ? open : undefined" :row-to="row => detailRoute(row.id)" :row-actions="rowMenu" :noun="n => t('customers.list.noun', n)" :search-label="t('customers.list.searchLabel')" :caption="t('customers.list.title')"
          searchable selectable sync-query @update:open="id => (open = id ?? null)" @rows="onRows">
          <template #toolbar><FacetFilter v-model="clauses" :facets="facetList" :distinct="live['customers.distinct']" :base-filter="base" :search="search" sync-query /></template>
          <template #tools><ColumnsPicker :choice="columnChoice" /></template>
          <template #cell-status="{ row }"><Badge :variant="statusTone[row.status]" :plain="!statusTone[row.status]" :class="{ usual: row.status === 'active' }">{{ t(statusKeys[row.status]) }}</Badge></template>
          <template #cell-country="{ row }">{{ names.country(row.country) }}</template>
          <template #cell-owner="{ row }">{{ names.owner(row.owner) }}</template>
          <template #cell-activeAt="{ row }"><template v-if="row.lastOrderAt">{{ names.age(row.lastOrderAt) }}</template><span v-else class="none">{{ t('customers.list.noOrder') }}</span></template>
          <!-- Nothing to pay is an empty cell: a text without letters, for with no text at all the table would write 0. -->
          <template #cell-waiting="{ row }"><template v-if="row.waiting > 0"><span :class="row.late ? 'late' : 'open'">{{ t(row.late ? 'customers.list.late' : 'customers.list.waits') }}</span> {{ names.money(row.waiting) }}</template><template v-else>{{ '' }}</template></template>
          <template #cell-revenue="{ row }">{{ names.money(row.revenue) }}</template>
          <template #cell-createdAt="{ row }">{{ names.day(row.createdAt) }}</template>
          <template #bulk="{ selected: keys }">
            <Menu :items="users.items.value.map(user => ({ label: user.name, action: 'updateCustomer', run: () => void handOver(keys, user.id) }))">
              <template #trigger="{ toggle, expanded }"><Button size="sm" v-bind="expanded" @click="toggle"><template #icon><Icon name="user" /></template>{{ t('customers.list.actions.handOver') }}</Button></template>
            </Menu>
            <Button size="sm" :loading="exporting" @click="exportCsv({ where: { field: 'id', op: 'in', value: keys.map(String) } })"><template #icon><Icon name="download" /></template>{{ t('customers.list.export') }}</Button>
            <Button size="sm" variant="danger-quiet" data-action="deleteCustomer" @click="remove(keys.map(key => ({ id: String(key), name: known.get(String(key))?.name })))"><template #icon><Icon name="trash-2" /></template>{{ t('customers.list.actions.delete') }}</Button>
          </template>
          <template #empty="{ search: asked, filters, stale, clear }">
            <EmptyState v-if="emptyOf(asked !== '' || filters.length > 0, stale) === 'narrowed'" :query="asked" :filters="filters">
              <template #action><Button @click="clear">{{ t(filters.length > 0 ? 'ui.clearFilters' : 'ui.clearSearch') }}</Button></template>
            </EmptyState>
            <EmptyState v-else-if="said === 'view'" :title="t('customers.list.emptyView')" />
            <EmptyState v-else icon="users" :title="t('customers.list.emptyFirst')" :description="t('customers.list.emptyFirstHint')">
              <template #action><Button variant="primary" data-action="createCustomer" @click="creating = true"><template #icon><Icon name="plus" /></template>{{ t('customers.list.create') }}</Button></template>
            </EmptyState>
          </template>
        </SearchTable>
      </template>
      <template #status="{ item }"><Badge v-if="item.status !== 'active'" :variant="statusTone[item.status]">{{ t(statusKeys[item.status]) }}</Badge></template>
      <template #default="{ item }"><DescriptionList :items="factsOf(item)" :columns="1" :save="(key, value) => save(item.id, key, value)" /></template>
    </DetailDrawer>

    <NewCustomer v-model="creating" @created="showCreated" />
  </Page>
</template>

<style scoped>
.none { color: var(--ui-muted); }
/* In two lines no column names the figure, and there is room for what is not as usual only. */
.open { display: none; color: var(--ui-muted); }
@container (max-width: 34rem) { .usual { display: none; } .open { display: inline; } }
.late { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
</style>
