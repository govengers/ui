// The per-entity part of the orders list: its columns for each step of an order, the filters, the order it
// begins with and the menu of a row. OrdersPage.vue composes the blocks around it.
import type { Order, OrderStatus } from '@/fake/api'
import type { FacetDefinition } from '../../../../ui/blocks/FacetFilter/facets'
import type { MenuItem } from '../../../../ui/Menu/Menu.vue'
import type { TableColumn, TableSort } from '../../../../ui/Table/Table.vue'
import { statuses, type OrderActions } from './orders'

export type Translate = (key: string) => string

/** Each step shows the day that matters in it; only the mixed list names the step. What waits for its money is held against a transfer, which has the VAT in it. */
const own: Record<OrderStatus, readonly string[]> = { draft: [], open: ['dueAt'], paid: ['paidAt'], shipped: ['shippedAt'], cancelled: ['reason'] }

/**
 * `step`: the tab, none for all orders. `oneCustomer`: a filter leaves the orders of one only, whose name is in the filter. The name
 * takes what the widths of the others leave, so the columns stay where they are from page to page.
 */
export function columns(t: Translate, step: OrderStatus | undefined, oneCustomer: boolean): TableColumn[] {
  const day = { figures: true, sortable: 'desc', kind: 'date' } as const
  const all: Record<string, TableColumn> = {
    number: { key: 'number', label: t('starter.orders.number'), width: '6.25rem', figures: true, sortable: 'desc' },
    customerName: { key: 'customerName', label: t('starter.orders.customer'), sortable: true, kind: 'text' },
    createdAt: { key: 'createdAt', label: t('starter.orders.createdAt'), width: '8rem', ...day, ...(step !== undefined && { hideOnPhone: true, from: 45 }) },
    dueAt: { key: 'dueAt', label: t('starter.orders.dueAt'), width: '13.25rem', ...day, sortable: true },
    paidAt: { key: 'paidAt', label: t('starter.orders.paidAt'), width: '11rem', ...day, sortable: true },
    shippedAt: { key: 'shippedAt', label: t('starter.orders.shippedAt'), width: '8rem', ...day },
    status: { key: 'status', label: t('starter.orders.status'), width: '8rem' },
    reason: { key: 'reason', label: t('starter.orders.reason'), width: '20rem' },
    total: { key: 'total', label: t('starter.orders.total'), width: '6.25rem', sortable: 'desc', align: 'end', unit: t('starter.orders.net'), ...(step === 'open' && { hideOnPhone: true, from: 50 }) },
    gross: { key: 'gross', label: t('starter.orders.toPay'), width: '6rem', align: 'end', unit: t('starter.orders.stillToPay') },
  }
  return ['number', ...(oneCustomer ? [] : ['customerName']), 'createdAt', ...(step === undefined ? ['status'] : own[step]), 'total', ...(step === 'open' ? ['gross'] : [])].map((key) => all[key]!)
}

/** What has waited longest comes first where something has to be done, the newest where one looks something up. */
export function defaultSort(step: OrderStatus | undefined): TableSort {
  if (step === 'open') return { key: 'dueAt', direction: 'asc' }
  if (step === 'paid') return { key: 'paidAt', direction: 'asc' }
  return { key: step === 'shipped' ? 'shippedAt' : 'createdAt', direction: 'desc' }
}

/** Names for ids and codes, amounts as people read them: the page builds them from its reads and the locale. */
export interface Names {
  customer: (id: string) => string
  country: (code: string) => string
  status: (status: OrderStatus) => string
  /** Cents where there are any: what a filter says is what it asks for. */
  money: (value: number) => string
}

/** The filters; the status only where the tab does not say it already. */
export function facets(t: Translate, names: Names, step: OrderStatus | undefined): FacetDefinition[] {
  return [
    { key: 'customerId', label: t('starter.orders.customer'), labelOf: names.customer },
    { key: 'createdAt', label: t('starter.orders.createdAt'), type: 'date' },
    { key: 'dueAt', label: t('starter.orders.dueAt'), type: 'date', presets: ['today', 'thisWeek', 'thisMonth', 'lastMonth'] },
    { key: 'total', label: t('starter.orders.total'), type: 'number', format: names.money, unit: '€', digits: 2, ranges: [{ to: 200 }, { from: 200, to: 500 }, { from: 500 }] },
    { key: 'country', label: t('starter.orders.country'), labelOf: names.country },
    ...(step === undefined ? [{ key: 'status', label: t('starter.orders.status'), values: statuses.map((status) => ({ value: status, label: names.status(status) })) }] : []),
  ]
}

/** The menu of a row: where it leads, and what comes next for this order, whose number it says: on a phone the menu may lie over the row. */
export function rowActions(t: Translate, { next, remind }: Pick<OrderActions, 'next' | 'remind'>): (order: Order) => MenuItem[] {
  return (order) => {
    const step = next(order)
    return [
      { label: t('starter.orders.open'), icon: 'arrow-right', to: { name: 'orders.detail', params: { id: order.id } } },
      { label: t('starter.orders.openCustomer'), icon: 'user', to: { name: 'customers.detail', params: { id: order.customerId } } },
      ...(step ? [{ label: '-' }, { label: step.label, hint: order.number, icon: step.icon, action: step.action, disabled: step.busy, run: () => void step.run() }] : []),
      ...(order.late ? [{ label: t('starter.orders.remind'), icon: 'mail' as const, run: () => void remind(order) }] : []),
    ]
  }
}
