// The record of a destruction as it is written: what is gone, a line for each. It is kept outside the
// tables because the rows are not there any more.
import type { Day, Id } from '../model/types'
import { printDay } from '../papers/print'
import type { RecordContent } from '../papers'
import type { Destroyed } from '../papers/destruction'
import { nameOf } from './refuse'
import { today, type Context } from './shown'

/** By the run. */
export const gone = new Map<Id, (Destroyed & { /** The last day it had to be kept. */ until: Day })[]>()

/** What the record of a run says by now, in the order of the list. */
export function written(context: Context, id: Id): RecordContent {
  const day = today(context)
  const year = day.slice(0, 4)
  const documents = gone.get(id) ?? []
  const ends: Day[] = [...new Set(documents.map(({ until }) => until))].sort()
  const number = context.tables.documents.filter(({ type, date }) => type === 'record' && date?.startsWith(year)).length + 1
  return { number: `${year}-${String(number).padStart(2, '0')}`, date: day, by: nameOf(context.user), reason: ends.length === 0 ? 'End of the retention period' : `End of the retention period${ends.length > 1 ? ', at the latest' : ''} on ${printDay(ends.at(-1)!)}`, documents }
}
