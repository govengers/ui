// The yearly decision: destroy, keep longer, put on hold, release. Destroying is the one thing here
// that has no way back; it runs document by document and leaves a record, also of a run that was stopped.
import { nonEmpty } from '../../../../fake/rules'
import type { Destruction, Id } from '../../model/types'
import { classOf, isDue, keepUntil, mayGo } from '../../rules/retention'
import { recordKey } from '../../papers'
import { gone, written } from '../record'
import { refuse } from '../refuse'
import { today, type Context } from '../shown'
import { aDay, call, ids, newDocument, note } from './shared'

const classNames = { vouchers: 'Vouchers, 8 years', letters: 'Letters, 6 years', accounts: 'Annual accounts, 10 years', contracts: 'Contracts, 6 years', logs: 'Temperature logs, 3 years', records: 'Records, 10 years', inUse: '' } as const
/** One after the other, so that each line of the record is seen to be written and Stop still finds something to stop; all of them in about six seconds, however many there are. */
const stepTime = 110
const steps = 54

function goOn(context: Context, id: Id): void {
  context.after(stepTime, () => {
    const job = context.tables.destructions.find((each) => each.id === id)
    if (job?.status !== 'running') return
    const next = job.documents.slice(job.done, job.done + Math.ceil(job.documents.length / steps))
    // Somebody may have put it on hold since, or kept it longer: what holds before the run holds before each of them.
    const goes = (document: Id): boolean => context.tables.documents.some((each) => each.id === document && mayGo(each, today(context)))
    const stayed = next.filter((document) => !goes(document))
    for (const document of next) if (!stayed.includes(document)) destroy(context, id, document)
    const done = job.done + next.length
    context.update('destructions', id, { done, stayed: [...job.stayed, ...stayed] })
    if (done < job.documents.length) goOn(context, id)
    else finish(context, id, 'completed')
  })
}
function destroy(context: Context, job: Id, id: Id): void {
  const document = context.get('documents', id)
  gone.set(job, [...(gone.get(job) ?? []), { number: id, title: document.title, date: document.date ?? '', rule: classNames[classOf(document.type)?.id ?? 'inUse'], until: keepUntil(document, today(context))!, ...(document.paperCopy === null ? {} : { place: document.paperCopy }) }])
  if (document.paperCopy !== null) context.update('destructions', job, { shred: [...context.get('destructions', job).shred, { title: document.title, place: document.paperCopy }] })
  context.remove('documents', id)
  for (const table of ['versions', 'routes', 'notes', 'activity'] as const) for (const row of context.tables[table].filter((each) => each.document === id)) context.remove(table, row.id)
  // A link to nothing is no link: it ends with the last document in it.
  for (const share of context.tables.shares.filter(({ documents }) => documents.some((shared) => shared.id === id))) {
    const left = share.documents.filter((shared) => shared.id !== id)
    context.update('shares', share.id, { documents: left, ...(left.length === 0 && share.revokedAt === null ? { revokedAt: context.now() } : {}) })
  }
}
function finish(context: Context, id: Id, status: 'completed' | 'stopped'): Destruction {
  if (!gone.has(id)) return context.update('destructions', id, { status })!
  const { documents, done } = context.get('destructions', id)
  const content = { ...written(context, id), chosen: documents.length, ...(status === 'stopped' ? { stoppedAt: done } : {}) }
  const record = newDocument(context, { title: `Record of destruction ${content.number}`, type: 'record', state: 'filed', folder: 'destruction', date: content.date, source: 'created' }, { size: 41_300 + content.documents.length * 214, paper: recordKey(content) })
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
        const { hold } = context.get('documents', id)
        // The document says who put it on hold only as long as it is: from now on its history has to.
        if (hold !== null && !context.tables.activity.some((each) => each.document === id && each.what === 'held' && each.at === hold.at)) context.insert('activity', { id: context.id(), document: id, by: hold.by, at: hold.at, what: 'held', to: hold.reason })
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
      if (context.tables.destructions.some(({ status }) => status === 'running')) refuse('destroying', {})
      for (const id of documents) {
        const document = context.get('documents', id)
        if (document.hold !== null) refuse('held', { document: document.title, hold: document.hold.reason })
        if (!isDue(document, today(context))) refuse('notDue', { document: document.title })
      }
      const job = context.insert('destructions', { id: context.id(), documents: [...documents], done: 0, stayed: [], shred: [], status: 'running', record: null, startedAt: context.now() })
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
