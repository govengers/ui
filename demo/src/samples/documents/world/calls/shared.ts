// What the calls have in common. A call that changed something answers an undo token with it
// (fake/world.ts): the store has kept the rows as they were, so no call writes its own way back.
import { worldOf } from '../../../../fake/world'
import type { Rule } from '../../../../fake/rules'
import type { Activity, ActivityKind, DocumentRow, Id, Route, Tables } from '../../model/types'
import { isOpen } from '../../rules/approval'
import { nameOf, refuse } from '../refuse'
import type { Context, Shown } from '../shown'

export const { call, upload } = worldOf<Tables, Shown>()

/** Ids of rows, at least one. */
export const ids: Rule<string[]> = { problem: (value) => (Array.isArray(value) && value.length > 0 && value.every((id) => typeof id === 'string') ? undefined : 'must be a list with at least one entry') }
export const aDay: Rule<string> = { problem: (value) => (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) ? undefined : 'must be a day') }

export function note(context: Context, document: Id, what: ActivityKind, more: Pick<Activity, 'field' | 'from' | 'to'> = {}): void {
  context.insert('activity', { id: context.id(), document, by: context.user, at: context.now(), what, ...more })
}
export const openRoute = (context: Context, document: Id): Route | undefined => context.tables.routes.find((route) => route.document === document && isOpen(route))

/** The route a decision is about. When there is none any more, says who ended it. `read`: the version the person had before them; an answer to it is none to a newer one. */
export function routeToDecide(context: Context, id: Id | undefined, read?: number): Route {
  const document = context.get('documents', id)
  const route = openRoute(context, document.id)
  if (route !== undefined) return read === undefined || read === route.version ? route : refuse('newerVersion', { document: document.title, version: String(route.version) })
  const last = context.tables.routes.filter((each) => each.document === document.id).at(-1)
  return last?.state === 'withdrawn' ? refuse('withdrawn', { document: document.title, person: nameOf(last.askedBy), at: last.finishedAt ?? last.since }) : refuse('decided', { document: document.title })
}
/** The next free number: the record of a destruction, an upload. */
export const nextNumber = ({ tables }: Context): Id => `DOC-${String(Math.max(0, ...tables.documents.map(({ id }) => Number(id.slice(4)))) + 1).padStart(4, '0')}`

export function newDocument(context: Context, given: Partial<DocumentRow> & Pick<DocumentRow, 'title' | 'state' | 'source'>, version: { size: number; note?: string; paper?: string; file?: { name: string; type: string; url: string } }): DocumentRow {
  const id = nextNumber(context)
  const row = context.insert('documents', {
    id, type: null, folder: null, partner: null, date: null, amount: null, fields: [], tags: [], owner: context.user, version: 1, arrivedAt: context.now(),
    paperCopy: null, endsOn: null, keepLonger: null, hold: null, duplicateOf: null, suggestedFolder: null, trashedAt: null, ...given,
  })
  context.insert('versions', { id: `${id}/1`, document: id, number: 1, by: context.user, at: context.now(), size: version.size, note: version.note ?? '', paper: version.paper ?? null, ...(version.file ? { file: version.file } : {}) })
  return row
}
