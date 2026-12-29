// What the start page WatchDashboard reads: everything that is late, stopped or waits for somebody,
// whatever kind of record it is, in the order in which it is needed; and what happened in the last day.
import type { DayEvent, Need, NeedGroup, Needs, OrderRow, Shown, Tables } from './data'
import type { Context as ContextOf } from './world'

type Context = ContextOf<Tables, Shown>

/** So many of each group are sent when nobody asks for more; the counts are those of all. */
export const needsPerGroup = 25
/** What stands still first: it holds up others, is seldom more than one, and mostly nobody has it yet. Then what one of us can finish; a late payment waits for somebody else. */
const order: readonly NeedGroup[] = ['stopped', 'waiting', 'late']

/** What a customer transfers for an order. */
const withVat = ({ total, vat }: { total: number; vat: number }): number => Math.round((total + vat) * 100) / 100

/** The orders, jobs and questions on which somebody has to do something; the ones that wait longest first. `owner: 'me'` is what waits for the reader. */
export function needsOf(context: Context, { owner, limit }: { owner?: string; limit?: string } = {}): Needs {
  const customers = new Map(context.tables.customers.map((customer) => [customer.id, customer]))
  const users = new Map(context.tables.users.map((user) => [user.id, { id: user.id, name: user.name }]))
  const all: Need[] = []
  for (const { id, customerId, customerName, number, status, late, held, createdAt, dueAt, paidAt, total, vat } of context.rows('orders')) {
    const step = late ? { group: 'late', act: 'pay', since: dueAt } as const
      : status === 'paid' && !held ? { group: 'waiting', act: 'ship', since: paidAt } as const
        : status === 'draft' ? { group: 'waiting', act: 'confirm', since: createdAt } as const : undefined
    if (step === undefined) continue
    const customer = customers.get(customerId)
    all.push({
      ...step, id: `order:${id}`, record: id, number, name: customerName, since: step.since ?? createdAt, amount: withVat({ total, vat }), route: `/orders/${id}`,
      // What a colleague wrote about the customer explains why nothing has come in; it says nothing about a parcel.
      note: late ? customer?.reason || customer?.note || '' : '', owner: users.get(customer?.owner ?? '') ?? null,
    })
  }
  for (const { id, kind, status, error, errorClass, finishedAt, createdAt } of context.tables.jobs) {
    if (status === 'failed') all.push({ id: `job:${id}`, group: 'stopped', act: 'retry', record: id, number: null, name: kind, note: error, since: finishedAt ?? createdAt, owner: null, amount: null, route: null, ...(errorClass === 'permanent' && { lasting: true as const }) })
  }
  for (const { id, title, body, open, route, createdAt } of context.rows('notifications')) {
    if (open) all.push({ id: `question:${id}`, group: 'waiting', act: 'answer', record: id, number: null, name: title, note: body ?? '', since: createdAt, owner: users.get(context.user) ?? null, amount: null, route })
  }
  all.sort((one, other) => order.indexOf(one.group) - order.indexOf(other.group) || (one.since < other.since ? -1 : 1))
  const asked = owner === 'me' ? all.filter((need) => need.owner?.id === context.user) : all
  const of = (group: NeedGroup): Need[] => asked.filter((need) => need.group === group)
  return {
    late: of('late').length, stopped: of('stopped').length, waiting: of('waiting').length,
    items: order.flatMap((group) => of(group).slice(0, Number(limit) || needsPerGroup)),
  }
}

/** What came in, went out and stopped since this time yesterday, oldest first. */
export function lastDayOf(context: Context): DayEvent[] {
  const from = new Date(context.clock.now() - 86_400_000).toISOString()
  const names = new Map(context.tables.customers.map((customer) => [customer.id, customer.name]))
  const amounts = new Map(context.rows('orders').map((order) => [order.id, withVat(order)]))
  const events: DayEvent[] = []
  const add = (order: OrderRow, kind: DayEvent['kind'], at: string | null): void => {
    if (at === null || at < from) return
    events.push({ id: `${kind}:${order.id}`, kind, at, name: names.get(order.customerId) ?? '', number: order.number, amount: amounts.get(order.id) ?? null, route: `/orders/${order.id}` })
  }
  for (const row of context.tables.orders) {
    if (row.status !== 'draft') add(row, 'placed', row.createdAt)
    add(row, 'paid', row.paidAt)
    add(row, 'shipped', row.shippedAt)
    add(row, 'stopped', row.cancelledAt)
  }
  for (const { id, kind, status, finishedAt } of context.tables.jobs) {
    if (status === 'failed' && finishedAt !== null && finishedAt >= from) events.push({ id: `stopped:${id}`, kind: 'stopped', at: finishedAt, name: kind, number: null, amount: null, route: null })
  }
  return events.sort((one, other) => (one.at < other.at ? -1 : 1))
}
