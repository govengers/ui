// The read behind the leading figure of the Dashboard: what was ordered in twelve weeks. A week here
// is seven days in a row and the last one ends today, so every bar holds the same number of days and
// a Monday morning does not look like a fall.
import { differenceInCalendarDays, format, startOfDay, subDays } from 'date-fns'
import type { Order, Sales } from './data'

const weeks = 12
const cents = (value: number): number => Math.round(value * 100)

/** Every order that was placed counts, whether it is paid yet or not; a draft and a cancelled one do not. */
export function salesOf(orders: readonly Order[], now: number): Sales {
  const today = startOfDay(now)
  const sums = Array.from({ length: 2 * weeks }, () => ({ orders: 0, cents: 0 }))
  for (const order of orders) {
    if (order.status === 'draft' || order.status === 'cancelled') continue
    const sum = sums[Math.floor(differenceInCalendarDays(today, new Date(order.createdAt)) / 7)]
    if (sum === undefined) continue
    sum.orders += 1
    sum.cents += cents(order.total)
  }
  const total = (from: number, to: number): number => sums.slice(from, to).reduce((all, sum) => all + sum.cents, 0) / 100
  const day = (ago: number): string => format(subDays(today, ago), 'yyyy-MM-dd')
  return {
    weeks: sums.slice(0, weeks).map((sum, ago) => ({ from: day(ago * 7 + 6), to: day(ago * 7), orders: sum.orders, total: sum.cents / 100 })).reverse(),
    orders: sums.slice(0, weeks).reduce((all, sum) => all + sum.orders, 0),
    total: total(0, weeks),
    before: total(weeks, 2 * weeks),
  }
}
