// The record of a destruction as it is written: what is gone, a line for each. It is kept outside the
// tables because the rows are not there any more.
import type { Id } from '../model/types'
import type { RecordContent } from '../papers'
import type { Destroyed } from '../papers/destruction'
import { nameOf } from './refuse'
import { today, type Context } from './shown'

/** By the run. */
export const gone = new Map<Id, Destroyed[]>()

/** What the record of a run says by now, in the order of the list. */
export function written(context: Context, id: Id): RecordContent {
  const day = today(context)
  const year = day.slice(0, 4)
  const number = context.tables.documents.filter(({ type, date }) => type === 'record' && date?.startsWith(year)).length + 1
  return { number: `${year}-${String(number).padStart(2, '0')}`, date: day, by: nameOf(context.user), reason: `End of the retention period on 31 December ${Number(year) - 1}`, documents: gone.get(id) ?? [] }
}
