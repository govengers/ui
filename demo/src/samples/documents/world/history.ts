// What happened to a document, newest first. Most of it other rows know already: when it came, who
// decided, which versions there are, which notes. Only what nothing else says is in `activity`.
import { personOf } from '../model/people'
import type { ActivityKind, DocumentRow, Id, Moment } from '../model/types'
import type { Context } from './shown'

export interface HistoryEntry {
  id: Id
  at: Moment
  /** Empty: the application itself. */
  by: string
  what: ActivityKind | 'arrived' | 'askedApproval' | 'approved' | 'sentBack' | 'handedOver' | 'version' | 'noted' | 'resolvedNote' | 'shared' | 'opened'
  from?: string
  to?: string
}
export function historyOf({ tables }: Context, document: DocumentRow): HistoryEntry[] {
  const { id } = document
  const name = (person: Id): string => personOf(person).name
  const entries: HistoryEntry[] = [{ id: `${id}-arrived`, at: document.arrivedAt, by: document.source === 'created' ? name(document.owner) : '', what: 'arrived', to: document.source }]
  for (const route of tables.routes.filter((each) => each.document === id)) {
    entries.push({ id: `${route.id}-asked`, at: route.at, by: name(route.askedBy), what: 'askedApproval', ...(route.message ? { to: route.message } : {}) })
    for (const [index, step] of route.steps.entries()) {
      if (step.handedFrom) entries.push({ id: `${route.id}-${index}-handed`, at: step.handedFrom.at, by: name(step.handedFrom.person), what: 'handedOver', to: step.people.map(name).join(', '), from: step.handedFrom.reason })
      for (const { by, at, answer, comment } of step.decisions) entries.push({ id: `${route.id}-${index}-${by}`, at, by: name(by), what: answer, ...(comment ? { to: comment } : {}) })
    }
  }
  for (const version of tables.versions.filter((each) => each.document === id && each.number > 1)) entries.push({ id: version.id, at: version.at, by: name(version.by), what: 'version', from: String(version.number), to: version.note })
  for (const note of tables.notes.filter((each) => each.document === id)) {
    entries.push({ id: note.id, at: note.at, by: name(note.by), what: 'noted', to: note.text, from: String(note.page) })
    if (note.resolvedAt !== null) entries.push({ id: `${note.id}-resolved`, at: note.resolvedAt, by: name(note.by), what: 'resolvedNote', to: note.text })
  }
  for (const share of tables.shares.filter(({ documents }) => documents.some((shared) => shared.id === id))) {
    entries.push({ id: `${share.id}-shared`, at: share.at, by: name(share.by), what: 'shared', to: share.forWhom })
    for (const [index, visit] of share.visits.entries()) entries.push({ id: `${share.id}-${index}`, at: visit.at, by: share.forWhom, what: 'opened' })
  }
  for (const entry of tables.activity.filter((each) => each.document === id)) entries.push({ id: entry.id, at: entry.at, by: name(entry.by), what: entry.what, ...(entry.from === undefined ? {} : { from: entry.from }), ...(entry.to === undefined ? {} : { to: entry.to }) })
  return entries.sort((one, other) => other.at.localeCompare(one.at))
}
