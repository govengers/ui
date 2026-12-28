// What the orders list and the order record share: the steps of an order, how far it is late, and
// the calls that move it on, each with a way back.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { differenceInCalendarDays } from 'date-fns'
import { useLiveConnection } from '@/api/vue'
import { calls, type Order, type OrderLine, type OrderStatus, type Undo } from '@/fake/api'
import { toast } from '../../../../ui/Toast/toast'
import { formatDate } from '../../../../ui/format'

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
  confirm(order: Pick<Order, 'id' | 'number'>): Promise<void>
  /** Money came in for these. */
  pay(ids: readonly string[]): Promise<void>
  ship(ids: readonly string[]): Promise<void>
  cancel(order: Pick<Order, 'id' | 'number'>, reason: string): Promise<void>
  statusName: ComputedRef<(status: OrderStatus) => string>
}

export function useOrderActions(): OrderActions {
  const { t, locale } = useI18n()
  const connection = useLiveConnection()

  /** Says what happened and offers to take it back. */
  function done(message: string, { undo }: Undo): void {
    toast({
      message, variant: 'success', duration: 10_000,
      action: {
        label: t('starter.undo'),
        run: () => void connection.value.call(calls.undo, {}, { undo }).then(
          () => toast({ message: t('starter.undone') }),
          () => toast({ message: t('starter.undoLate'), variant: 'danger' }),
        ),
      },
    })
  }

  return {
    async confirm({ id, number }) {
      const order = await connection.value.call(calls.confirmOrder, { id }, undefined)
      done(t('starter.order.confirmed', { number, date: formatDate(order.dueAt!, locale.value) }), order)
    },
    async pay(ids) {
      done(t('starter.orders.paid', { n: ids.length }, ids.length), await connection.value.call(calls.payOrders, {}, { ids: [...ids] }))
    },
    async ship(ids) {
      done(t('starter.orders.shipped', { n: ids.length }, ids.length), await connection.value.call(calls.shipOrders, {}, { ids: [...ids] }))
    },
    async cancel({ id, number }, reason) {
      done(t('starter.order.cancelled', { number }), await connection.value.call(calls.cancelOrder, { id }, { reason }))
    },
    statusName: computed(() => (status: OrderStatus) => t(`starter.status.${status}`)),
  }
}

/** The address of the list as it was left: back from a record leads to the same rows. */
export let listAddress = '/orders'
export function rememberList(address: string): void {
  listAddress = address
}
