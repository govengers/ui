// What the orders list and the order record share: the steps of an order, how far it is late, and
// the calls that move it on, each with a way back.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { differenceInCalendarDays } from 'date-fns'
import { useLiveConnection } from '@/api/vue'
import { calls, live, type Order, type OrderLine, type OrderStatus, type Undo } from '@/fake/api'
import type { IconName } from '../../../../ui/Icon/icons'
import { toast } from '../../../../ui/Toast/toast'
import { formatCurrency, formatDate } from '../../../../ui/format'
import { errorText } from '../../../../ui/submit'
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

/** What comes next for an order: its words, the call and how to run it. */
export interface NextStep {
  label: string
  icon: IconName
  action: string
  run: () => Promise<boolean>
}

export interface OrderActions {
  /** Each answers true when it went through. */
  confirm(order: Pick<Order, 'id' | 'number'>): Promise<boolean>
  /** Money came in for these. */
  pay(ids: readonly string[]): Promise<boolean>
  ship(ids: readonly string[]): Promise<boolean>
  cancel(order: Pick<Order, 'id' | 'number'>, reason: string): Promise<boolean>
  /** Opens a mail to the customer of a late order in the person's own mail program, with the words in it: they read it, change it and send it. */
  remind(order: Order): Promise<void>
  /** The one step that comes next; none once it is shipped or cancelled. */
  next(order: Pick<Order, 'id' | 'number' | 'status'>): NextStep | undefined
  statusName: ComputedRef<(status: OrderStatus) => string>
}

/** `onFailure`: a list says it in a toast; a record throws it on, to stand beside its button. */
export function useOrderActions(onFailure: 'toast' | 'throw' = 'toast'): OrderActions {
  const { t, locale } = useI18n()
  const connection = useLiveConnection()
  const { change } = useUndo()

  /** The server keeps the rows as they were and gives a token for them. */
  const step = (text: string, act: () => Promise<Undo>): Promise<boolean> =>
    change({ text, do: act, undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }), onFailure })

  const confirm: OrderActions['confirm'] = ({ id, number }) => step(t('starter.order.confirmed', { number }), () => connection.value.call(calls.confirmOrder, { id }, undefined))
  const pay: OrderActions['pay'] = (ids) => step(t('starter.orders.paid', { n: ids.length }, ids.length), () => connection.value.call(calls.payOrders, {}, { ids: [...ids] }))
  const ship: OrderActions['ship'] = (ids) => step(t('starter.orders.shipped', { n: ids.length }, ids.length), () => connection.value.call(calls.shipOrders, {}, { ids: [...ids] }))
  async function remind({ customerId, number, createdAt, dueAt, total, vat, currency }: Order): Promise<void> {
    try {
      const { contact, email } = await connection.value.query(live['customers.item'], { id: customerId })
      const day = (at: string | null) => (at === null ? '' : formatDate(at, locale.value))
      const [subject, body] = [t('starter.orders.reminder.subject', { number }), t('starter.orders.reminder.body', { contact, number, placed: day(createdAt), due: day(dueAt), amount: formatCurrency(total + vat, locale.value, currency) })]
      Object.assign(document.createElement('a'), { href: `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` }).click()
    } catch (failure) {
      toast({ message: errorText(failure, t), variant: 'danger' })
    }
  }
  function next(order: Pick<Order, 'id' | 'number' | 'status'>): NextStep | undefined {
    if (order.status === 'draft') return { label: t('starter.order.confirm'), icon: 'check', action: 'confirmOrder', run: () => confirm(order) }
    if (order.status === 'open') return { label: t('starter.orders.pay'), icon: 'check', action: 'payOrders', run: () => pay([order.id]) }
    if (order.status === 'paid') return { label: t('starter.orders.ship'), icon: 'truck', action: 'shipOrders', run: () => ship([order.id]) }
    return undefined
  }

  return {
    confirm, pay, ship, remind, next,
    cancel: ({ id, number }, reason) => step(t('starter.order.cancelled', { number }), () => connection.value.call(calls.cancelOrder, { id }, { reason })),
    statusName: computed(() => (status: OrderStatus) => t(`starter.status.${status}`)),
  }
}
