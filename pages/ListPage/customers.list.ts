// The per-entity part of the customers list (D32): columns, facets, tabs, row and bulk actions.
// The ONE file a project edits per entity; ListPage.vue composes the blocks around it. Labels are
// keys of this folder's messages.ts, translated through the `t` the page hands in.
import type { RouteLocationRaw } from 'vue-router'
// In a project: import type { Customer, CustomerStatus } from '@/api/api'
import type { Customer, CustomerStatus } from '@/fake/api'
import type { ColumnOption } from '../../ui/blocks/ColumnsPicker/columns'
import type { FacetDefinition } from '../../ui/blocks/FacetFilter/facets'
import type { Description } from '../../ui/DescriptionList/DescriptionList.vue'
import type { IconName } from '../../ui/Icon/icons'
import type { MenuItem } from '../../ui/Menu/Menu.vue'
import type { TableColumn, TableKey, TableSort } from '../../ui/Table/Table.vue'

export type Translate = (key: string) => string

/** The detail route of one row: the router names routes like their page (`customers.detail`). */
export const detailRoute = (id: string): RouteLocationRaw => ({ name: 'customers.detail', params: { id } })

export const statuses: readonly CustomerStatus[] = ['active', 'onHold', 'churned']
export const statusKeys: Record<CustomerStatus, string> = {
  active: 'customers.list.status.active',
  onHold: 'customers.list.status.onHold',
  churned: 'customers.list.status.churned',
}
/** Only the status somebody has to see has a colour; the others stay plain words. */
export const statusTone: Partial<Record<CustomerStatus, 'warning'>> = { onHold: 'warning' }

/** The application's tag vocabulary: a list field gets no distinct read, so its values are given. */
export const tags = ['enterprise', 'smb', 'partner', 'priority', 'trial', 'reseller', 'public-sector'] as const

export type CustomerColumn = TableColumn & ColumnOption

/** What is `optional` is off until somebody picks it in the ColumnsPicker, which remembers the choice. */
export function columns(t: Translate): CustomerColumn[] {
  return [
    { key: 'name', label: t('customers.list.fields.name'), sortable: true, required: true },
    { key: 'email', label: t('customers.list.fields.email'), sortable: true, optional: true },
    { key: 'status', label: t('customers.list.fields.status'), sortable: true, width: '7rem' },
    { key: 'country', label: t('customers.list.fields.country'), sortable: true, from: 48 },
    { key: 'owner', label: t('customers.list.fields.owner'), sortable: true, optional: true },
    { key: 'revenue', label: t('customers.list.fields.revenue'), sortable: true, align: 'end' },
    { key: 'createdAt', label: t('customers.list.fields.createdAt'), figures: true, sortable: true, from: 40 },
  ]
}

export const defaultSort: TableSort = { key: 'createdAt', direction: 'desc' }

/** Names for ids and codes: the page builds them from its reads and the locale. */
export interface Names {
  owner: (id: string) => string
  country: (code: string) => string
}

/** The facets (D31). No facet may be keyed search, sort, page, item, t or tab: those URL keys are taken. */
export function facets(t: Translate, names: Names): FacetDefinition[] {
  return [
    { key: 'status', label: t('customers.list.fields.status'), short: true, values: statuses.map(value => ({ value, label: t(statusKeys[value]) })) },
    { key: 'country', label: t('customers.list.fields.country'), labelOf: names.country },
    { key: 'owner', label: t('customers.list.fields.owner'), labelOf: names.owner },
    { key: 'tags', label: t('customers.list.fields.tags'), array: true, values: tags.map(tag => ({ value: tag, label: tag })) },
  ]
}

/** How a value is written, in the reader's language. */
export interface Written {
  money: (amount: number) => string
  day: (date: string) => string
}

/** What the drawer leads with: at most two numbers. */
export const figures = (t: Translate, { money }: Written) => (row: Customer) => [
  { label: t('customers.list.fields.revenue'), value: row.revenue, format: money },
  { label: t('customers.list.fields.waiting'), value: row.waiting, format: money, note: row.late ? t('customers.list.late') : undefined },
]

/** What the drawer says about one, and what of it can be changed there. */
export const facts = (t: Translate, names: Names, { day }: Written) => (row: Customer): Description[] => [
  { key: 'contact', label: t('customers.list.fields.contact'), value: row.contact, edit: true },
  { key: 'email', label: t('customers.list.fields.email'), value: row.email, href: `mailto:${row.email}`, copy: true, edit: { type: 'email', required: true } },
  { key: 'address', label: t('customers.list.fields.address'), value: `${row.street}, ${row.postalCode} ${row.city}, ${names.country(row.country)}` },
  { key: 'owner', label: t('customers.list.fields.owner'), value: names.owner(row.owner) },
  { key: 'createdAt', label: t('customers.list.fields.createdAt'), value: day(row.createdAt) },
  { key: 'note', label: t('customers.list.fields.note'), value: row.note, edit: { multiline: true } },
]

export interface ListTab {
  value: string
  label: string
  /** The tab's fixed clause on status; none is every row. */
  status?: CustomerStatus | undefined
}

/** The counted views (D32): each a fixed clause, never a chip; `?tab=<value>` in the URL. */
export function tabs(t: Translate): ListTab[] {
  return [{ value: 'all', label: t('customers.list.tabs.all') }, ...statuses.map(status => ({ value: status, label: t(statusKeys[status]), status }))]
}

export interface RowHandlers {
  open: (row: Customer) => void
  remove: (row: Customer) => void
}

/** The row menu: items carry the livewire call name as `action` (D23). */
export function rowActions(t: Translate, on: RowHandlers): (row: Customer) => MenuItem[] {
  return row => [
    { label: t('customers.list.actions.open'), icon: 'eye', run: () => on.open(row) },
    { label: t('customers.list.actions.edit'), icon: 'pencil', to: detailRoute(row.id) },
    { label: '-' },
    { label: t('customers.list.actions.delete'), icon: 'trash', danger: true, action: 'deleteCustomer', run: () => on.remove(row) },
  ]
}

export interface BulkAction {
  label: string
  icon: IconName
  /** The livewire call name of a mutating action (D23). */
  action?: string | undefined
  danger?: boolean | undefined
  run: (keys: TableKey[]) => void
}

export function bulkActions(t: Translate, on: { export: (keys: TableKey[]) => void; remove: (keys: TableKey[]) => void }): BulkAction[] {
  return [
    { label: t('customers.list.actions.exportSelected'), icon: 'download', run: on.export },
    { label: t('customers.list.actions.deleteSelected'), icon: 'trash', action: 'deleteCustomer', danger: true, run: on.remove },
  ]
}
