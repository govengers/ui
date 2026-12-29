// What the server knows about one customer beside the row itself: the figures a record leads with, and
// the history: what colleagues wrote down and changed. What became of an order is told by the order.

import { differenceInCalendarDays, format, startOfMonth, subMonths } from 'date-fns'
import type { CustomerChange, CustomerEvent, CustomerFigures, CustomerNoteRow, CustomerRow, Order, OrderRow, OrdersMonth, Shown, Tables, User } from './data'
import type { Context as ContextOf } from './world'

type Context = ContextOf<Tables, Shown>

const day = 86_400_000
const cents = (value: number): number => Math.round(value * 100)
const sum = (orders: readonly Order[]): number => orders.reduce((total, order) => total + cents(order.total), 0) / 100
/** The money has come in. */
const earned = ({ status }: Pick<OrderRow, 'status'>): boolean => status === 'paid' || status === 'shipped'

/** Days of the calendar since a day that has passed: at least one. */
export const daysPast = (due: string, now: number): number => Math.max(1, differenceInCalendarDays(now, Date.parse(due)))

export function figuresOf(context: Context, id: string): CustomerFigures {
  const { revenue, waiting } = context.shown('customers', id)
  const orders = context.rows('orders').filter((order) => order.customerId === id)
  const now = context.clock.now()
  /** Placed between so many days ago and so many days ago. */
  const between = (from: number, to: number): Order[] => orders.filter((order) => earned(order) && Date.parse(order.createdAt) > now - from * day && Date.parse(order.createdAt) <= now - to * day)
  const open = orders.filter((order) => order.status === 'open')
  const longest = open.reduce<Order | undefined>((first, order) => (first === undefined || order.dueAt! < first.dueAt! ? order : first), undefined)
  const keyOf = (moment: Date | number): string => format(moment, 'yyyy-MM')
  const months = Array.from({ length: 13 }, (_, index): OrdersMonth => {
    const month = keyOf(subMonths(startOfMonth(now), 12 - index))
    const own = orders.filter((order) => keyOf(new Date(order.createdAt)) === month)
    return { month, orders: own.length, revenue: sum(own.filter(earned)) }
  })
  return {
    revenue, waiting, recent: sum(between(90, 0)), before: sum(between(180, 90)),
    waitingOrders: open.length, lateDays: longest?.late ? daysPast(longest.dueAt!, now) : 0, longestWaiting: longest?.id ?? null, months,
  }
}

export function historyOf(context: Context, id: string, limit: number): { items: CustomerEvent[]; total: number } {
  context.get('customers', id)
  const nameOf = (user: string): string | null => context.tables.users.find((each) => each.id === user)?.name ?? null
  const all = context.tables.customerNotes.filter((note) => note.customerId === id).sort((one, other) => (one.at < other.at ? 1 : -1))
  return { items: all.slice(0, limit).map((note) => ({ id: note.id, at: note.at, by: nameOf(note.by), kind: note.kind, changes: note.changes, text: note.text })), total: all.length }
}

/** What a history remembers of a change; the rest of a row nobody asks about later. */
const remembered = ['name', 'contact', 'phone', 'email', 'street', 'postalCode', 'city', 'country', 'status', 'owner', 'tags', 'note', 'reason'] as const satisfies readonly (keyof CustomerRow)[]

export function changesOf(before: CustomerRow, after: CustomerRow): CustomerChange[] {
  return remembered.map((field) => ({ field, from: String(before[field]), to: String(after[field]) })).filter(({ from, to }) => from !== to)
}

/** What somebody wrote down after a call, a visit or a mail: customer, days ago, who, what. */
const written: readonly [customer: string, daysAgo: number, by: number, text: string][] = [
  ['Hotel Kranichhof', 9, 1, 'Two more machines in the breakfast room from March. They expect about 6 kg more a week.'],
  ['Hotel Kranichhof', 96, 3, 'Invoices go to the accounting department in Hanover now, the delivery stays the same.'],
  ['Klinikum Auental, Cafeteria', 21, 2, 'New tender in autumn. They want an offer for three years, with the decaf in it.'],
  ['Bäckerei Thormählen & Söhne', 34, 1, 'Deliver before 7:00, afterwards nobody is at the ramp.'],
  ['Kaffeehaus Ringelblum', 48, 3, 'Tasted the new Huila with the baristas. They take it from the next order on.'],
  ['Brouwer & Zoon Koffiehuis', 62, 4, 'Asked for the 250 g bags with their own label. We said not under 200 pieces.'],
  ['Kontor Deichgraben Coworking', 3, 1, 'Called about the open order. The invoice is lying with the new office manager, she looks at it this week.'],
  ['Kontor Deichgraben Coworking', 71, 5, 'The oat drink goes to the second floor, the coffee to the first.'],
  ['Rückenwind Radcafé', 17, 2, 'The terrace opens in March. Twice the oat drink from then on.'],
  ['Boulangerie Mirabelle', 5, 4, 'Reminded them by mail. No answer yet.'],
]

/**
 * How the customers came to be what they are: added by the colleague who owns them, put on hold when
 * the order that waits had become late, given up once nothing came any more, and what was written down.
 */
export function seedNotes(customers: readonly CustomerRow[], orders: readonly OrderRow[], users: readonly User[], now: number): CustomerNoteRow[] {
  const notes: Omit<CustomerNoteRow, 'id'>[] = []
  for (const customer of customers) {
    const add = (at: number, note: Partial<CustomerNoteRow>): void => {
      if (at <= now) notes.push({ customerId: customer.id, at: new Date(at).toISOString(), by: customer.owner, kind: 'noted', changes: [], text: '', ...note })
    }
    const own = orders.filter((order) => order.customerId === customer.id)
    const last = Date.parse(own.at(-1)?.createdAt ?? customer.createdAt)
    add(Date.parse(customer.createdAt), { kind: 'added' })
    if (customer.status !== 'active') {
      const unpaid = own.find((order) => order.status === 'open')
      const at = customer.status === 'onHold' ? Date.parse(unpaid?.dueAt ?? customer.createdAt) + 2 * day : last + 75 * day
      add(Math.min(at, now - 3_600_000), { kind: 'changed', changes: [{ field: 'status', from: 'active', to: customer.status }], text: customer.reason })
    }
    for (const [name, daysAgo, by, text] of written) if (name === customer.name) add(new Date(now - daysAgo * day).setHours(9 + by, (daysAgo * 7) % 60, 0, 0), { by: users[by]?.id ?? customer.owner, text })
  }
  return notes.sort((one, other) => (one.at < other.at ? -1 : 1)).map((note, index) => ({ id: `cnt-${String(index + 1).padStart(3, '0')}`, ...note }))
}
