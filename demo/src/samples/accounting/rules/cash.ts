// The bank account of the next weeks, day by day: what is committed, and the same with open invoices
// paid on the day they are due.
import { addDays } from './money'

export interface Movement {
  date: string
  /** What it is: the id of a bill or an invoice, or a key of `expected` in the seed. */
  of: string
  /** Negative leaves the account. */
  amount: number
}
export interface CashDay {
  date: string
  committed: number
  withInvoices: number
  movements: Movement[]
  income: Movement[]
}

/** Every day from today to `until`, so that a line drawn over it never changes its number of points. */
export function cashDays(start: number, today: string, until: string, committed: readonly Movement[], income: readonly Movement[]): CashDay[] {
  const days: CashDay[] = []
  let sure = start
  let hoped = start
  for (let date = today; date <= until; date = addDays(date, 1)) {
    // What should have happened already happens today.
    const on = (list: readonly Movement[]): Movement[] => list.filter((movement) => movement.date === date || (date === today && movement.date < today))
    const movements = on(committed)
    const paid = on(income)
    for (const { amount } of movements) sure += amount
    for (const { amount } of [...movements, ...paid]) hoped += amount
    days.push({ date, committed: sure, withInvoices: hoped, movements, income: paid })
  }
  return days
}

export function lowest(days: readonly CashDay[], line: 'committed' | 'withInvoices'): CashDay | undefined {
  return days.reduce<CashDay | undefined>((low, day) => (low === undefined || day[line] < low[line] ? day : low), undefined)
}
