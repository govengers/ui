// The VAT return: file a month, and file it again corrected.
import { addMonths, monthOf } from '../rules/money'
import { taxMonthOf } from '../rules/vat'
import { books, isFiled, need, Refused, stamp, today, write, type Back } from '../state/books'
import { entries, figuresOf, missingIn } from '../state/derived'

const ticket = (month: string, count: number): string => `demo-${month}-${String(count).padStart(4, '0')}`

/** Refuses what would be wrong to send, before anything goes out. */
export function mustBeReady(month: string): void {
  if (isFiled(month)) throw new Refused('filed', { month })
  if (month >= monthOf(today())) throw new Refused('stillRunning', { month })
  if (books.periods[addMonths(month, -1)]?.state === 'open') throw new Refused('earlierFirst', { month: addMonths(month, -1) })
  const { lines } = missingIn(month)
  if (lines > 0) throw new Refused('linesOpen', { count: lines, month })
}

/** What goes out with a month although its day is a later one: the corrections of it. */
const lateIn = (month: string): string[] => entries.value.filter((entry) => taxMonthOf(entry) === month && monthOf(entry.date) !== month).map(({ id }) => id)

/** The return goes out and the month is closed: no entry dated in it can be written, changed or taken away any more. */
export function fileReturn(month: string): Back {
  mustBeReady(month)
  return write((to) => to.put('periods', { id: month, state: 'filed', filedAt: stamp(), ticket: ticket(month, 1), figures: figuresOf(month), late: lateIn(month) }))
}

/** The fields that differ from what the tax office has. */
export function changedSince(month: string): string[] {
  const sent = books.periods[month]?.figures
  const now = figuresOf(month)
  return sent === undefined ? [] : Object.keys(now).filter((field) => field !== 'ledger' && now[field] !== sent[field])
}
export function mustDiffer(month: string): void {
  if (need('periods', month).state !== 'filed') throw new Refused('notFiled', { month })
  if (changedSince(month).length === 0) throw new Refused('nothingChanged', { month })
}

/** The return again, with what was reversed since: line 10 of the form says that it corrects. What went out before it stays on record. */
export function correctReturn(month: string): Back {
  mustDiffer(month)
  const { filedAt = '', ticket: number = '', figures = {}, earlier = [] } = need('periods', month)
  const before = [...earlier, { filedAt, ticket: number, figures }]
  return write((to) => to.patch('periods', month, { filedAt: stamp(), ticket: ticket(month, before.length + 1), figures: figuresOf(month), earlier: before, late: lateIn(month) }))
}
