// The per-entity part of the customers list (D32): columns, filters, views and the menu of a row.
// The ONE file a project edits per entity; ListPage.vue composes the blocks around it. Labels are
// keys of this folder's messages.ts, translated through the `t` the page hands in.
import type { RouteLocationRaw } from 'vue-router'
// In a project: import type { Customer, CustomerStatus } from '@/api/api'
import type { Customer, CustomerStatus } from '@/fake/api'
import type { ColumnOption } from '../../ui/blocks/ColumnsPicker/columns'
import type { FacetDefinition } from '../../ui/blocks/FacetFilter/facets'
import type { Description } from '../../ui/DescriptionList/DescriptionList.vue'
import type Figure from '../../ui/Figure/Figure.vue'
import type { MenuItem } from '../../ui/Menu/Menu.vue'
import type { TableColumn, TableSort } from '../../ui/Table/Table.vue'

export type Translate = (key: string, named?: Record<string, unknown>) => string

/** The page of one row: the router names routes like their page (`customers.detail`). */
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
    { key: 'city', label: t('customers.list.fields.city'), sortable: true, from: 52 },
    { key: 'contact', label: t('customers.list.fields.contact'), sortable: true, optional: true },
    { key: 'email', label: t('customers.list.fields.email'), sortable: true, optional: true },
    { key: 'country', label: t('customers.list.fields.country'), sortable: true, optional: true },
    { key: 'owner', label: t('customers.list.fields.owner'), sortable: true, optional: true },
    { key: 'activeAt', label: t('customers.list.fields.activeAt'), figures: true, sortable: 'desc', phone: 'detail' },
    { key: 'status', label: t('customers.list.fields.status'), sortable: true, phone: 'detail' },
    { key: 'waiting', label: t('customers.list.fields.waiting'), sortable: 'desc', align: 'end', phone: 'figure' },
    { key: 'revenue', label: t('customers.list.fields.revenue'), sortable: 'desc', align: 'end', from: 42 },
    { key: 'createdAt', label: t('customers.list.fields.createdAt'), figures: true, sortable: 'desc', optional: true },
  ]
}

/** Whom one had to do with last comes first. */
export const defaultSort: TableSort = { key: 'activeAt', direction: 'desc' }

/** Names for ids and codes, amounts and times as people read them: the page builds them from its reads and the locale. */
export interface Names {
  owner: (id: string) => string
  country: (code: string) => string
  /** Whole euros. */
  money: (value: number) => string
  /** "3 days ago", from a week on the date. */
  age: (at: string) => string
  day: (at: string) => string
}

/** The filters (D31). None may be keyed search, sort, page, size, item or tab: those keys of the address are taken. */
export function facets(t: Translate, names: Names): FacetDefinition[] {
  return [
    { key: 'waiting', label: t('customers.list.fields.waiting'), type: 'number', format: names.money, unit: '€', ranges: [{ from: 1 }, { from: 500 }, { from: 1000 }] },
    { key: 'activeAt', label: t('customers.list.fields.activeAt'), type: 'date' },
    { key: 'country', label: t('customers.list.fields.country'), labelOf: names.country },
    { key: 'owner', label: t('customers.list.fields.owner'), labelOf: names.owner },
    { key: 'tags', label: t('customers.list.fields.tags'), array: true, values: tags.map(tag => ({ value: tag, label: tag })) },
    { key: 'revenue', label: t('customers.list.fields.revenue'), type: 'number', format: names.money, unit: '€', ranges: [{ to: 1000 }, { from: 1000, to: 5000 }, { from: 5000 }] },
    { key: 'createdAt', label: t('customers.list.fields.createdAt'), type: 'date' },
  ]
}

/** What the preview leads with: do they owe something, and what are they worth. At most two. */
export const figures = (t: Translate, names: Names) => (row: Customer): InstanceType<typeof Figure>['$props'][] => [
  { label: t('customers.list.fields.waiting'), value: row.waiting, format: names.money, note: row.late ? t('customers.list.lateNote') : undefined },
  { label: t('customers.list.fields.revenue'), value: row.revenue, format: names.money, note: row.lastOrderAt ? t('customers.list.lastOrderNote', { when: names.age(row.lastOrderAt) }) : t('customers.list.noOrder') },
]

/** What the preview says about one, and what of it can be changed there. A note goes first: for one on hold it is the reason. */
export function facts(t: Translate, names: Names): (row: Customer) => Description[] {
  return row => {
    const note: Description = { key: 'note', label: t('customers.list.fields.note'), value: row.note, edit: { multiline: true } }
    return [
      ...(row.note ? [note] : []),
      { key: 'contact', label: t('customers.list.fields.contact'), value: row.contact, edit: true },
      { key: 'email', label: t('customers.list.fields.email'), value: row.email, href: `mailto:${row.email}`, copy: true, edit: { type: 'email', required: true } },
      { key: 'city', label: t('customers.list.fields.city'), value: [row.city, names.country(row.country)].filter(Boolean).join(', ') },
      { key: 'owner', label: t('customers.list.fields.owner'), value: names.owner(row.owner) },
      { key: 'createdAt', label: t('customers.list.fields.createdAt'), value: names.day(row.createdAt) },
      ...(row.note ? [] : [note]),
    ]
  }
}

export interface ListTab {
  value: string
  label: string
  /** The tab's fixed clause on status; none is every row. */
  status?: CustomerStatus | undefined
}

/** The counted views (D32): each a fixed clause, never a chip; `?tab=<value>` in the address. */
export function tabs(t: Translate): ListTab[] {
  return [{ value: 'all', label: t('customers.list.tabs.all') }, ...statuses.map(status => ({ value: status, label: t(statusKeys[status]), status }))]
}

/** The menu of a row: items carry the livewire call name as `action` (D23). */
export function rowActions(t: Translate, on: { remove: (row: Customer) => void }): (row: Customer) => MenuItem[] {
  return row => [
    { label: t('customers.list.actions.open'), icon: 'arrow-right', to: detailRoute(row.id) },
    { label: t('customers.list.actions.edit'), icon: 'pencil', to: { name: 'customers.detail', params: { id: row.id }, query: { edit: '1' } } },
    { label: '-' },
    { label: t('customers.list.actions.delete'), icon: 'trash-2', danger: true, action: 'deleteCustomer', run: () => on.remove(row) },
  ]
}
