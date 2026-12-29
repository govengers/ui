// What the orders list and the order record share: the steps of an order, how far it is late, and
// the calls that move it on, each with a way back.
import { computed, reactive, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { differenceInCalendarDays } from 'date-fns'
import { ApiError } from '@/api/runtime'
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

/** What some orders, or a sum of them, come to with their VAT. */
export const grossOf = (all: readonly Pick<Order, 'total' | 'vat'>[]): number => all.reduce((sum, { total, vat }) => sum + Math.round(total * 100) + Math.round(vat * 100), 0) / 100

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
  /** This order is on its way there. */
  busy: boolean
  run: () => Promise<boolean>
}

export interface OrderActions {
  /** Each answers true when it went through. */
  confirm(order: Pick<Order, 'id' | 'number'>): Promise<boolean>
  /** Money came in for these. `number`: of the one order, for what the toast says. */
  pay(ids: readonly string[], number?: string): Promise<boolean>
  ship(ids: readonly string[], number?: string): Promise<boolean>
  /** Rejects when it was refused: its dialog says why. */
  cancel(order: Pick<Order, 'id' | 'number'>, reason: string): Promise<boolean>
  /** Opens a mail to the customer of a late order in the person's own mail program, with the words in it: they read it, change it and send it. Nobody is reminded of what was paid meanwhile. */
  remind(order: Order): Promise<void>
  /** The one step that comes next; none once it is shipped or cancelled, nor as long as its customer is on hold and gets nothing. */
  next(order: Pick<Order, 'id' | 'number' | 'status' | 'held' | 'total' | 'vat' | 'currency'>): NextStep | undefined
  statusName: ComputedRef<(status: OrderStatus) => string>
}

/** What fails says so in a toast that names the order, with another try: whoever has gone on to the next one is not told about that one. */
export function useOrderActions(): OrderActions {
  const { t, locale } = useI18n()
  const connection = useLiveConnection()
  const { change } = useUndo()

  /** The server keeps the rows as they were and gives a token for them. */
  const step = (text: string, act: () => Promise<Undo>, failed?: string): Promise<boolean> =>
    change({ text, failed, onFailure: failed === undefined ? 'throw' : 'toast', do: act, undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }) })

  const confirm: OrderActions['confirm'] = ({ id, number }) => step(t('starter.order.confirmed', { number }), () => connection.value.call(calls.confirmOrder, { id }, undefined), t('starter.order.notConfirmed', { number }))
  /** "SO-10532 marked as paid", or how many. */
  const did = (what: 'paid' | 'shipped' | 'notPaid' | 'notShipped', { length: n }: readonly string[], number?: string): string => (n === 1 && number ? t(`starter.order.${what}`, { number }) : t(`starter.orders.${what}`, { n }, n))
  const pay: OrderActions['pay'] = (ids, number) => step(did('paid', ids, number), () => connection.value.call(calls.payOrders, {}, { ids: [...ids] }), did('notPaid', ids, number))
  const ship: OrderActions['ship'] = (ids, number) => step(did('shipped', ids, number), () => connection.value.call(calls.shipOrders, {}, { ids: [...ids] }).catch(held), did('notShipped', ids, number))
  /** The server names who is on hold; the sentence is ours, in the language of the person. */
  function held(failure: unknown): never {
    const name = failure instanceof ApiError ? failure.fields['customerId'] : undefined
    throw name ? Object.assign(new Error(t('starter.order.heldBack', { name })), { status: 409 }) : failure
  }
  async function remind({ id, customerId, number, createdAt, dueAt, total, vat, currency }: Order): Promise<void> {
    try {
      const { contact, email } = await connection.value.query(live['customers.item'], { id: customerId })
      const { late } = await connection.value.query(live['orders.item'], { id })
      if (!late) return void toast({ message: t('starter.orders.reminder.settled', { number }) })
      const day = (at: string | null) => (at === null ? '' : formatDate(at, locale.value))
      const [subject, body] = [t('starter.orders.reminder.subject', { number }), t('starter.orders.reminder.body', { contact, number, placed: day(createdAt), due: day(dueAt), amount: formatCurrency(total + vat, locale.value, currency) })]
      Object.assign(document.createElement('a'), { href: `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` }).click()
    } catch (failure) {
      toast({ message: errorText(failure, t), variant: 'danger' })
    }
  }
  const running = reactive(new Set<string>())
  const next: OrderActions['next'] = (order) => {
    const { id, number, status } = order
    const stepOf = (label: string, icon: IconName, action: string, act: () => Promise<boolean>): NextStep => ({
      label, icon, action, busy: running.has(id),
      // A menu that is opened again meanwhile does not send it twice.
      run: async () => {
        if (running.has(id)) return false
        running.add(id)
        return act().finally(() => running.delete(id))
      },
    })
    if (status === 'draft') return stepOf(t('starter.order.confirm'), 'check', 'confirmOrder', () => confirm(order))
    // The list and the customer say what an order is worth, without VAT: what has to be on the account is said where that is confirmed.
    if (status === 'open') return stepOf(t('starter.order.pay', { amount: formatCurrency(order.total + order.vat, locale.value, order.currency) }), 'check', 'payOrders', () => pay([id], number))
    if (status === 'paid' && !order.held) return stepOf(t('starter.orders.ship'), 'truck', 'shipOrders', () => ship([id], number))
    return undefined
  }

  return {
    confirm, pay, ship, remind, next,
    cancel: ({ id, number }, reason) => step(t('starter.order.cancelled', { number }), () => connection.value.call(calls.cancelOrder, { id }, { reason })),
    statusName: computed(() => (status: OrderStatus) => t(`starter.status.${status}`)),
  }
}
