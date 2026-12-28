// What happened to a document, newest first. Most of it other rows know already: when it came, who
// decided, which versions there are, which notes. Only what nothing else says is in `activity`.
import { personOf } from '../model/people'
import type { ActivityKind, ChangedValue, DocumentRow, Id, Moment } from '../model/types'
import { textOf } from '../papers'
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
/** "4 Notice": the clause or section a block belongs to; empty where the page has none. */
function placeOf(paper: string | null | undefined, block: Id): string {
  if (!paper) return ''
  const blocks = textOf(paper)
  const at = blocks.findIndex(({ id }) => id === block)
  return blocks.slice(0, at + 1).filter(({ heading }) => heading).at(-1)?.text ?? ''
}

export function historyOf({ tables }: Context, document: DocumentRow): HistoryEntry[] {
  const { id } = document
  const name = (person: Id): string => personOf(person).name
  const versions = tables.versions.filter((each) => each.document === id)
  const entries: HistoryEntry[] = [{ id: `${id}-arrived`, at: document.arrivedAt, by: document.source === 'created' ? name(document.owner) : '', what: 'arrived', to: document.source }]
  for (const route of tables.routes.filter((each) => each.document === id)) {
    entries.push({ id: `${route.id}-asked`, at: route.at, by: name(route.askedBy), what: 'askedApproval', said: route.message, version: route.version })
    for (const [index, step] of route.steps.entries()) {
      if (step.handedFrom) entries.push({ id: `${route.id}-${index}-handed`, at: step.handedFrom.at, by: name(step.handedFrom.person), what: 'handedOver', to: step.people.map(name).join(', '), said: step.handedFrom.reason })
      for (const { by, at, answer, comment = '' } of step.decisions) entries.push({ id: `${route.id}-${index}-${by}`, at, by: name(by), what: answer, said: comment })
    }
  }
  for (const { id: key, at, by, number, note, copyOf } of versions.filter((each) => each.number > 1)) entries.push({ id: key, at, by: name(by), what: 'version', version: number, said: note, ...(copyOf === undefined ? {} : { copyOf }) })
  for (const { id: key, at, by, text, block, version, resolvedAt } of tables.notes.filter((each) => each.document === id)) {
    const about = { said: text, version, note: { id: key, place: placeOf(versions.find(({ number }) => number === version)?.paper, block), open: resolvedAt === null } }
    entries.push({ id: key, at, by: name(by), what: 'noted', ...about })
    if (resolvedAt !== null) entries.push({ id: `${key}-resolved`, at: resolvedAt, by: name(by), what: 'resolvedNote', ...about, said: '' })
  }
  for (const share of tables.shares.filter(({ documents }) => documents.some((shared) => shared.id === id))) {
    entries.push({ id: `${share.id}-shared`, at: share.at, by: name(share.by), what: 'shared', to: share.forWhom })
    for (const [index, visit] of share.visits.entries()) entries.push({ id: `${share.id}-${index}`, at: visit.at, by: share.forWhom, what: 'opened' })
  }
  for (const { id: key, at, by, what, field, from, to } of tables.activity.filter((each) => each.document === id)) entries.push({ id: key, at, by: name(by), what, ...(field === undefined ? {} : { field }), ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) })
  return entries.sort((one, other) => other.at.localeCompare(one.at))
}
