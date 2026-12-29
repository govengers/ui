// What happened to a document, newest first. Most of it other rows know already: when it came, who
// decided, which versions there are, which notes. Only what nothing else says is in `activity`.
import { personOf } from '../model/people'
import type { Activity, ActivityKind, ChangedValue, DocumentRow, Id, Moment } from '../model/types'
import { headingOf } from '../papers'
import { handovers } from '../rules/approval'
import type { Context } from './shown'

export interface HistoryEntry {
  id: Id
  at: Moment
  /** Empty: the application itself. */
  by: string
  what: ActivityKind | 'arrived' | 'askedApproval' | 'approved' | 'sentBack' | 'handedOver' | 'version' | 'noted' | 'resolvedNote' | 'shared' | 'opened'
  /** What was changed. */
  field?: ChangedValue
  from?: string
  to?: string
  /** What somebody said about it, in their words. */
  said?: string
  /** The version it made, or the one a note stands on. */
  version?: number
  copyOf?: number
  note?: { id: Id; place: string; open: boolean }
}
/** What was said about a hold or a longer time is kept with the entry. */
function wordsOf({ what, from, to }: Activity): Pick<HistoryEntry, 'from' | 'to' | 'said'> {
  if (what === 'held' || what === 'released') return { said: to ?? '' }
  return what === 'keptLonger' ? { to: to!, said: from ?? '' } : { ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) }
}
export function historyOf({ tables }: Context, document: DocumentRow): HistoryEntry[] {
  const { id } = document
  const name = (person: Id): string => personOf(person).name
  const versions = tables.versions.filter((each) => each.document === id)
  const entries: HistoryEntry[] = [{ id: `${id}-arrived`, at: document.arrivedAt, by: document.source === 'created' ? name(document.owner) : '', what: 'arrived', to: document.source }]
  for (const route of tables.routes.filter((each) => each.document === id)) {
    entries.push({ id: `${route.id}-asked`, at: route.at, by: name(route.askedBy), what: 'askedApproval', said: route.message, version: route.version })
    for (const [index, step] of route.steps.entries()) {
      for (const { at, person, to, reason } of handovers(step)) entries.push({ id: `${route.id}-${index}-handed-${at}`, at, by: name(person), what: 'handedOver', to: name(to), said: reason })
      for (const { by, at, answer, comment = '' } of step.decisions) entries.push({ id: `${route.id}-${index}-${by}`, at, by: name(by), what: answer, said: comment })
    }
  }
  // The one it came with is the document itself.
  const first = Math.min(...versions.map(({ number }) => number))
  for (const { id: key, at, by, number, note, copyOf } of versions.filter((each) => each.number > first)) entries.push({ id: key, at, by: name(by), what: 'version', version: number, said: note, ...(copyOf === undefined ? {} : { copyOf }) })
  for (const { id: key, at, by, text, block, version, resolvedAt, resolvedBy = by } of tables.notes.filter((each) => each.document === id)) {
    const about = { said: text, version, note: { id: key, place: headingOf(versions.find(({ number }) => number === version)?.paper, block), open: resolvedAt === null } }
    entries.push({ id: key, at, by: name(by), what: 'noted', ...about })
    if (resolvedAt !== null) entries.push({ id: `${key}-resolved`, at: resolvedAt, by: name(resolvedBy), what: 'resolvedNote', ...about, said: '' })
  }
  for (const share of tables.shares.filter(({ documents }) => documents.some((shared) => shared.id === id))) {
    entries.push({ id: `${share.id}-shared`, at: share.at, by: name(share.by), what: 'shared', to: share.forWhom })
    for (const [index, visit] of share.visits.entries()) entries.push({ id: `${share.id}-${index}`, at: visit.at, by: '', what: 'opened', to: share.forWhom })
  }
  const kept = tables.activity.filter((each) => each.document === id)
  if (document.hold !== null && !kept.some(({ what, at }) => what === 'held' && at === document.hold!.at)) entries.push({ id: `${id}-held`, at: document.hold.at, by: name(document.hold.by), what: 'held', said: document.hold.reason })
  for (const each of kept) entries.push({ id: each.id, at: each.at, by: name(each.by), what: each.what, ...(each.field === undefined ? {} : { field: each.field }), ...wordsOf(each) })
  return entries.sort((one, other) => other.at.localeCompare(one.at))
}
