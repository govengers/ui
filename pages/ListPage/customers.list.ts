// What a list of customers has and a list of something else has not (D32): columns, filters, views,
// the menu of a row, and whether a row has a page of its own. ListPage.vue composes the blocks around
// it. Labels are keys of this folder's messages.ts, translated through the `t` the page hands in.
import type { RouteLocationRaw } from 'vue-router'
// In a project: import type { Customer, CustomerStatus } from '@/api/api'
import type { Customer, CustomerStatus } from '@/fake/api'
import type { ColumnOption } from '../../ui/blocks/ColumnsPicker/columns'
import type { FacetDefinition } from '../../ui/blocks/FacetFilter/facets'
import type { Description } from '../../ui/DescriptionList/DescriptionList.vue'
import type Figure from '../../ui/Figure/Figure.vue'
import type { MenuItem } from '../../ui/Menu/Menu.vue'
import type { TableColumn, TableSort } from '../../ui/Table/Table.vue'
import { phoneHref } from '../../ui/format'

export type Translate = (key: string, named?: Record<string, unknown>, plural?: number) => string

/** `false` while a customer has no page of its own: a press on a row opens the preview then, on a phone in a Sheet, and nothing leads to `detailRoute`. */
export const hasDetail: boolean = true
/** The page of one row: the router names routes like their page. */
export const detailName = 'customers.detail'
export const detailRoute = (id: string): RouteLocationRaw => ({ name: detailName, params: { id } })

export const statuses: readonly CustomerStatus[] = ['active', 'onHold', 'churned']
export const statusKeys: Record<CustomerStatus, string> = {
  active: 'customers.list.status.active',
  onHold: 'customers.list.status.onHold',
  churned: 'customers.list.status.churned',
}
/** Only the status somebody has to see has a colour; the others stay plain words. */
export const statusTone: Partial<Record<CustomerStatus, 'warning'>> = { onHold: 'warning' }

/** The application's tag vocabulary: a list field gets no distinct read, so its values are given. */
export const tags = ['priority', 'rental machine', 'early delivery', 'events', 'own label', 'reseller', 'sample box', 'public sector'] as const

export type CustomerColumn = TableColumn & ColumnOption

/**
 * What is `optional` is off until somebody picks it in the ColumnsPicker, which remembers the choice. All but the name have a
 * `width` for what stands in them, and the name takes the rest: without it every page of the list would have other columns.
 */
export function columns(t: Translate): CustomerColumn[] {
  return [
    { key: 'name', label: t('customers.list.fields.name'), sortable: true, kind: 'text', required: true },
    { key: 'city', label: t('customers.list.fields.city'), width: '9.5rem', sortable: true, kind: 'text', from: 62 },
    { key: 'contact', label: t('customers.list.fields.contact'), width: '11.5rem', sortable: true, kind: 'text', optional: true },
    { key: 'phone', label: t('customers.list.fields.phone'), width: '10rem', figures: true, optional: true },
    { key: 'email', label: t('customers.list.fields.email'), width: '22.5rem', sortable: true, kind: 'text', optional: true },
    { key: 'country', label: t('customers.list.fields.country'), width: '9.5rem', sortable: true, kind: 'text', optional: true },
    { key: 'owner', label: t('customers.list.fields.owner'), width: '9.5rem', sortable: true, kind: 'text', optional: true },
    { key: 'activeAt', label: t('customers.list.fields.activeAt'), width: '10.5rem', sortable: 'desc', kind: 'date', phone: 'detail' },
    { key: 'status', label: t('customers.list.fields.status'), width: '6rem', sortable: true, phone: 'detail' },
    { key: 'waiting', label: t('customers.list.fields.waiting'), width: '8.5rem', sortable: 'desc', align: 'end', phone: 'figure' },
    { key: 'revenue', label: t('customers.list.fields.revenue'), width: '7.5rem', sortable: 'desc', align: 'end', from: 46, phone: 'detail' },
    { key: 'createdAt', label: t('customers.list.fields.createdAt'), width: '9.5rem', figures: true, sortable: 'desc', kind: 'date', optional: true },
  ]
}

/** Whom one had to do with last comes first. */
export const defaultSort: TableSort = { key: 'activeAt', direction: 'desc' }

/** Names for ids and codes, amounts and times as people read them: the page builds them from its reads and the locale. */
export interface Names {
  owner: (id: string) => string
  country: (code: string) => string
  /** Whole euros, for the steps of a filter. */
  money: (value: number) => string
  /** With the cents, where there are any: what one tells the customer. */
  exact: (value: number) => string
  /** Always with the cents: a column adds up, and says what the orders of a customer say. */
  owed: (value: number) => string
  /** "3 days ago", from a week on the date. */
  age: (at: string) => string
  day: (at: string) => string
}

/** The filters (D31). None may be keyed search, sort, page, size, item or tab: those keys of the address are taken. */
export function facets(t: Translate, names: Names): FacetDefinition[] {
  return [
    { key: 'waiting', label: t('customers.list.fields.waiting'), type: 'number', format: names.exact, unit: '€', digits: 2, ranges: [{ from: 1 }, { from: 500 }, { from: 1000 }] },
    { key: 'overdue', label: t('customers.list.fields.overdue'), type: 'number', format: names.exact, unit: '€', digits: 2, ranges: [{ from: 1 }, { from: 500 }, { from: 1000 }] },
    { key: 'lastOrderAt', label: t('customers.list.fields.activeAt'), type: 'date' },
    { key: 'country', label: t('customers.list.fields.country'), labelOf: names.country },
    { key: 'owner', label: t('customers.list.fields.owner'), labelOf: names.owner },
    { key: 'tags', label: t('customers.list.fields.tags'), array: true, none: t('customers.list.noTags'), values: tags.map(tag => ({ value: tag, label: tag })) },
    { key: 'revenue', label: t('customers.list.fields.revenue'), type: 'number', format: names.money, unit: '€', ranges: [{ to: 1000 }, { from: 1000, to: 5000 }, { from: 5000 }] },
    { key: 'createdAt', label: t('customers.list.fields.createdAt'), type: 'date' },
  ]
}

/** What the preview leads with: do they owe something, and what are they worth. At most two, and none of one who has not ordered yet: their note leads. */
export const figures = (t: Translate, names: Names) => (row: Customer): InstanceType<typeof Figure>['$props'][] => (row.waiting === 0 && row.revenue === 0 ? [] : [
  { label: t('customers.list.net', { what: t('customers.list.fields.waiting') }), value: row.waiting, format: names.exact, ...(row.lateDays > 0 && { note: t(`customers.list.${row.overdue < row.waiting ? 'lateOf' : 'lateNote'}`, { n: row.lateDays, sum: names.exact(row.overdue) }, row.lateDays), noteTone: 'danger' as const }) },
  { label: t('customers.list.net', { what: t('customers.list.fields.revenue') }), value: row.revenue, format: names.exact },
])

/** What the preview says about one, and what of it can be changed there. First why they are on hold or have left, then the note. */
export function facts(t: Translate, names: Names): (row: Customer) => Description[] {
  return row => {
    const note: Description = { key: 'note', label: t('customers.list.fields.note'), value: row.note, edit: { multiline: true } }
    return [
      ...(row.status !== 'active' && row.reason ? [{ key: 'reason', label: t('customers.list.fields.reason'), value: row.reason }] : []),
      ...(row.note ? [note] : []),
      { key: 'contact', label: t('customers.list.fields.contact'), value: row.contact, edit: true },
      { key: 'phone', label: t('customers.list.fields.phone'), value: row.phone, empty: t('customers.list.noPhone'), href: row.phone && phoneHref(row.phone), copy: Boolean(row.phone), edit: { type: 'tel' } },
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
    ...(hasDetail ? [
      { label: t('customers.list.actions.open'), icon: 'arrow-right', to: detailRoute(row.id) },
      { label: t('customers.list.actions.edit'), icon: 'pencil', to: { name: detailName, params: { id: row.id }, query: { edit: '1' } } },
      { label: '-' },
    ] satisfies MenuItem[] : []),
    { label: t('customers.list.actions.delete'), icon: 'trash', danger: true, action: 'deleteCustomer', run: () => on.remove(row) },
  ]
}
