// What the orders list and the order record share: the steps of an order, how far it is late, and
// the calls that move it on, each with a way back.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { differenceInCalendarDays } from 'date-fns'
import { useLiveConnection } from '@/api/vue'
import { calls, type Order, type OrderLine, type OrderStatus, type Undo } from '@/fake/api'
import { useUndo } from '../../../../ui/undo'

export const statuses = ['draft', 'open', 'paid', 'shipped', 'cancelled'] as const satisfies readonly OrderStatus[]

/** Calendar days past the due date; 0 while there is time. */
export const daysLate = (order: Pick<Order, 'late' | 'dueAt'>, now = new Date()): number => (order.late && order.dueAt !== null ? Math.max(1, differenceInCalendarDays(now, new Date(order.dueAt))) : 0)

export interface Amounts { net: number; taxes: { rate: number; base: number; tax: number }[]; gross: number }
/** Net, VAT per rate on the sum of its lines, and both together; worked out in cents. */
export function amounts(lines: readonly Pick<OrderLine, 'quantity' | 'price' | 'vat'>[]): Amounts {
  const bases = new Map<number, number>()
  for (const line of lines) bases.set(line.vat, (bases.get(line.vat) ?? 0) + line.quantity * Math.round(line.price * 100))
  const net = [...bases.values()].reduce((sum, base) => sum + base, 0)
  const taxes = [...bases].filter(([rate]) => rate > 0).sort(([left], [right]) => left - right).map(([rate, base]) => ({ rate, base: base / 100, tax: Math.round((base * rate) / 100) / 100 }))
  return { net: net / 100, taxes, gross: (net + taxes.reduce((sum, { tax }) => sum + Math.round(tax * 100), 0)) / 100 }
}

export interface OrderActions {
  /** Each answers true when it went through. */
  confirm(order: Pick<Order, 'id' | 'number'>): Promise<boolean>
  /** Money came in for these. */
  pay(ids: readonly string[]): Promise<boolean>
  ship(ids: readonly string[]): Promise<boolean>
  cancel(order: Pick<Order, 'id' | 'number'>, reason: string): Promise<boolean>
  statusName: ComputedRef<(status: OrderStatus) => string>
}

/** `onFailure`: a list says it in a toast; a record throws it on, to stand beside its button. */
export function useOrderActions(onFailure: 'toast' | 'throw' = 'toast'): OrderActions {
  const { t } = useI18n()
  const connection = useLiveConnection()
  const { change } = useUndo()

  /** The server keeps the rows as they were and gives a token for them. */
  const step = (text: string, act: () => Promise<Undo>): Promise<boolean> =>
    change({ text, do: act, undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }), onFailure })

  return {
    confirm: ({ id, number }) => step(t('starter.order.confirmed', { number }), () => connection.value.call(calls.confirmOrder, { id }, undefined)),
    pay: (ids) => step(t('starter.orders.paid', { n: ids.length }, ids.length), () => connection.value.call(calls.payOrders, {}, { ids: [...ids] })),
    ship: (ids) => step(t('starter.orders.shipped', { n: ids.length }, ids.length), () => connection.value.call(calls.shipOrders, {}, { ids: [...ids] })),
    cancel: ({ id, number }, reason) => step(t('starter.order.cancelled', { number }), () => connection.value.call(calls.cancelOrder, { id }, { reason })),
    statusName: computed(() => (status: OrderStatus) => t(`starter.status.${status}`)),
  }
}

/** The address of the list as it was left: back from a record leads to the same rows. */
export let listAddress = '/orders'
export function rememberList(address: string): void {
  listAddress = address
}
