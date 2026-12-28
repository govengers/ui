// The yearly decision: destroy, keep longer, put on hold, release. Destroying is the one thing here
// that has no way back; it runs document by document and leaves a record, also of a run that was stopped.
import { nonEmpty } from '../../../../fake/rules'
import type { Destruction, Id } from '../../model/types'
import { classOf, isDue } from '../../rules/retention'
import { recordKey } from '../../papers'
import type { Destroyed } from '../../papers/destruction'
import { nameOf, refuse } from '../refuse'
import { today, type Context } from '../shown'
import { aDay, call, ids, newDocument, note } from './shared'

const classNames = { vouchers: 'Vouchers, 8 years', letters: 'Letters, 6 years', accounts: 'Annual accounts, 10 years', contracts: 'Contracts, 6 years', logs: 'Temperature logs, 3 years', records: 'Records, 10 years', inUse: '' } as const
/** All of them in about three seconds, however many there are. */
const stepTime = 110
const steps = 27

/** What is gone, by number, for the record; kept outside the tables because the rows are not there any more. */
const gone = new Map<Id, Destroyed[]>()

function goOn(context: Context, id: Id): void {
  context.after(stepTime, () => {
    const job = context.tables.destructions.find((each) => each.id === id)
    if (job?.status !== 'running') return
    const next = job.documents.slice(job.done, job.done + Math.ceil(job.documents.length / steps))
    // Somebody may have put it on hold since.
    for (const document of next) if (context.tables.documents.some((each) => each.id === document && each.hold === null)) destroy(context, id, document)
    const done = job.done + next.length
    context.update('destructions', id, { done })
    if (done < job.documents.length) goOn(context, id)
    else finish(context, id, 'completed')
  })
}
function destroy(context: Context, job: Id, id: Id): void {
  const document = context.get('documents', id)
  gone.set(job, [...(gone.get(job) ?? []), { number: id, title: document.title, date: document.date ?? '', rule: classNames[classOf(document.type)?.id ?? 'inUse'] }])
  context.remove('documents', id)
  for (const table of ['versions', 'routes', 'notes', 'activity'] as const) for (const row of context.tables[table].filter((each) => each.document === id)) context.remove(table, row.id)
  for (const share of context.tables.shares.filter(({ documents }) => documents.some((shared) => shared.id === id))) context.update('shares', share.id, { documents: share.documents.filter((shared) => shared.id !== id) })
}
function finish(context: Context, id: Id, status: 'completed' | 'stopped'): Destruction {
  if (!gone.has(id)) return context.update('destructions', id, { status })!
  const day = today(context)
  const year = day.slice(0, 4)
  const number = context.tables.documents.filter(({ type, date }) => type === 'record' && date?.startsWith(year)).length + 1
  const documents = (gone.get(id) ?? []).sort((one, other) => one.rule.localeCompare(other.rule) || one.date.localeCompare(other.date))
  const record = newDocument(context, { title: `Record of destruction ${year}-${String(number).padStart(2, '0')}`, type: 'record', state: 'filed', folder: 'destruction', date: day, source: 'created' }, {
    size: 41_300 + documents.length * 214,
    paper: recordKey({ number: `V-${year}-${String(number).padStart(2, '0')}`, date: day, by: nameOf(context.user), reason: `End of the retention period on 31 December ${Number(year) - 1}`, documents }),
  })
  gone.delete(id)
  return context.update('destructions', id, { status, record: record.id })!
}

export const retentionCalls = {
  placeHold: call({
    body: { documents: ids, reason: nonEmpty },
    run(context, _: Record<never, string>, { documents, reason }) {
      for (const id of documents) {
        context.get('documents', id)
        context.update('documents', id, { hold: { reason: reason.trim(), by: context.user, at: context.now() } })
        note(context, id, 'held', { to: reason.trim() })
      }
      return { documents: documents.length }
    },
  }),
  /** Ends a protection, so it asks why. */
  releaseHold: call({
    body: { documents: ids, reason: nonEmpty },
    run(context, _: Record<never, string>, { documents, reason }) {
      for (const id of documents) {
        context.get('documents', id)
        context.update('documents', id, { hold: null })
        note(context, id, 'released', { to: reason.trim() })
      }
      return { documents: documents.length }
    },
  }),
  extendRetention: call({
    body: { documents: ids, until: aDay, reason: nonEmpty },
    run(context, _: Record<never, string>, { documents, until, reason }) {
      if (until <= today(context)) refuse('endsPast', {})
      for (const id of documents) {
        context.get('documents', id)
        context.update('documents', id, { keepLonger: { until, reason: reason.trim(), by: context.user } })
        note(context, id, 'keptLonger', { to: until, from: reason.trim() })
      }
      return { documents: documents.length }
    },
  }),
  /** Not to be undone: do not offer the token of its answer, and clear the history of the application. */
  destroyDocuments: call({
    body: { documents: ids },
    run(context, _: Record<never, string>, { documents }): Destruction {
      for (const id of documents) {
        const document = context.get('documents', id)
        if (document.hold !== null) refuse('held', { document: document.title, hold: document.hold.reason })
        if (!isDue(document, today(context))) refuse('notDue', { document: document.title })
      }
      const job = context.insert('destructions', { id: context.id(), documents: [...documents], done: 0, status: 'running', record: null, startedAt: context.now() })
      goOn(context, job.id)
      return job
    },
  }),
  /** What is destroyed is destroyed and has its record; the rest is still due and can be chosen again. */
  stopDestruction: call({
    run(context, { id }: { id: string }) {
      const job = context.get('destructions', id)
      return job.status === 'running' ? finish(context, id, 'stopped') : job
    },
  }),
}
