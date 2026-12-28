// The VAT return: file a month, and file it again corrected.
import { addMonths, monthOf } from '../rules/money'
import { books, isFiled, need, Refused, stamp, today, write, type Back } from '../state/books'
import { figuresOf, missingIn } from '../state/derived'

const ticket = (month: string, count: number): string => `demo-${month}-${String(count).padStart(4, '0')}`

/** The return goes out and the month is closed: no entry dated in it can be written, changed or taken away any more. */
export function fileReturn(month: string): Back {
  if (isFiled(month)) throw new Refused('filed', { month })
  if (month >= monthOf(today())) throw new Refused('stillRunning', { month })
  if (books.periods[addMonths(month, -1)]?.state === 'open') throw new Refused('earlierFirst', { month: addMonths(month, -1) })
  const { lines } = missingIn(month)
  if (lines > 0) throw new Refused('linesOpen', { count: lines, month })
  return write((to) => to.put('periods', { id: month, state: 'filed', filedAt: stamp(), ticket: ticket(month, 1), figures: figuresOf(month) }))
}

/** The return again, with what was reversed since: line 10 of the form says that it corrects. */
export function correctReturn(month: string): Back {
  const period = need('periods', month)
  if (period.state !== 'filed') throw new Refused('notFiled', { month })
  const figures = figuresOf(month)
  if (period.figures?.['83'] === figures['83']) throw new Refused('nothingChanged', { month })
  const corrections = (period.corrections ?? 0) + 1
  return write((to) => to.patch('periods', month, { filedAt: stamp(), ticket: ticket(month, corrections + 1), figures, corrections }))
}
