// What came in, as an account reads it: the twelve whole months, what they are held against, the month
// that runs, and which customers it came from. Every sum here is that of the orders its link shows
// (`status=paid,shipped` in the days between `from` and `to`), so a figure can be followed to its entries.
import { endOfMonth, format, startOfMonth, subDays, subMonths } from 'date-fns'
import type { Customer, CustomersSum, Order, OrdersSum, RevenueByCustomer, RevenueMonth, RevenueYear, Shown, Tables } from './data'
import type { Context as ContextOf } from './world'

type Context = ContextOf<Tables, Shown>

const monthOf = (moment: Date | string): string => format(moment, 'yyyy-MM')
const dayOf = (moment: Date): string => format(moment, 'yyyy-MM-dd')
const sum = (orders: readonly Order[]): number => orders.reduce((total, order) => total + Math.round(order.total * 100), 0) / 100
/** The money has come in. */
const earned = ({ status }: Order): boolean => status === 'paid' || status === 'shipped'

/** The books before the orders moved in here: only what each month came to is left, January first. */
const closedBooks = [20_143.8, 19_872.15, 22_418.6, 23_061.25, 23_905.4, 21_190.75, 17_684.3, 18_902.55, 20_977.1, 22_846.95, 25_310.2, 24_688.45]

function yearOf(context: Context): { from: Date; to: Date; orders: Order[] } {
  const running = startOfMonth(context.clock.now())
  const [from, to] = [subMonths(running, 12), subDays(running, 1)]
  return { from, to, orders: context.rows('orders').filter((order) => earned(order) && new Date(order.createdAt) >= from && new Date(order.createdAt) < running) }
}

export function revenueYearOf(context: Context): RevenueYear {
  const { from, to, orders } = yearOf(context)
  const running = startOfMonth(context.clock.now())
  // The old books end where the orders begin: with a gap between them nobody knows what was before.
  const booked = orders.some((order) => monthOf(order.createdAt) === monthOf(from))
  const month = (start: Date, own: readonly Order[], before: number | null): RevenueMonth => ({ from: dayOf(start), to: dayOf(endOfMonth(start)), orders: own.length, revenue: sum(own), before })
  const months = Array.from({ length: 12 }, (_, index) => {
    const start = subMonths(running, 12 - index)
    return month(start, orders.filter((order) => monthOf(order.createdAt) === monthOf(start)), booked ? closedBooks[start.getMonth()]! : null)
  })
  const soFar = context.rows('orders').filter((order) => earned(order) && new Date(order.createdAt) >= running)
  return {
    from: dayOf(from), to: dayOf(to), orders: orders.length, total: sum(orders),
    before: booked ? closedBooks.reduce((cents, value) => cents + Math.round(value * 100), 0) / 100 : null,
    months, running: month(running, soFar, booked ? months[0]!.revenue : null),
  }
}

export function revenueByCustomerOf(context: Context, { limit }: { limit?: string }): RevenueByCustomer {
  const { from, to, orders } = yearOf(context)
  const by = new Map<string, Order[]>()
  for (const order of orders) by.set(order.customerId, [...(by.get(order.customerId) ?? []), order])
  const all = [...by].map(([id, own]) => ({ id, name: own[0]!.customerName, orders: own.length, revenue: sum(own) })).sort((one, other) => other.revenue - one.revenue || (one.name < other.name ? -1 : 1))
  return { from: dayOf(from), to: dayOf(to), total: sum(orders), customers: all.length, largest: all.slice(0, Number(limit) || 6) }
}

/** What the orders under a list's filter come to, those on its later pages included. */
export function ordersSumOf(context: Context, parameters: { filter?: string; filterId?: string }): OrdersSum {
  const orders = context.matching('orders', parameters)
  return { orders: orders.length, total: sum(orders), vat: orders.reduce((total, order) => total + Math.round(order.vat * 100), 0) / 100 }
}

/** The same for the customers of a list: what they owe, and what they brought in. */
export function customersSumOf(context: Context, parameters: { filter?: string; filterId?: string }): CustomersSum {
  const customers = context.matching('customers', parameters)
  const all = (of: (customer: Customer) => number): number => customers.reduce((total, customer) => total + Math.round(of(customer) * 100), 0) / 100
  return { customers: customers.length, waiting: all(({ waiting }) => waiting), revenue: all(({ revenue }) => revenue) }
}
