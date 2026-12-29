// What a read shows of a stored row: the names behind the ids, the folder's path, how long a document
// is kept, whose turn it is. Computed at every read, never stored.
import type { Context as ContextOf } from '../../../fake/world'
import { valueOf } from '../model/fields'
import { below, mayOpen, pathOf } from '../model/folders'
import { partnerOf } from '../model/partners'
import { personOf } from '../model/people'
import { dayOf } from '../model/time'
import type { Day, DocumentRow, Id, Moment, Person, Route, Share, Step, Tables, Version } from '../model/types'
import { sheetsOf } from '../papers'
import { currentStep, isOpen, waitingFor } from '../rules/approval'
import { stillInForce } from '../rules/force'
import { classOf, isDue, keepUntil, whyKept, type WhyKept } from '../rules/retention'
import type { ShownNotification } from './news'

export interface ShownDocument extends DocumentRow {
  /** The sender or the other side, in short and in full; the owner's name for our own papers. */
  from: string
  fromFull: string
  ownerName: string
  /** "Finance / Supplier invoices / 2027"; empty on the desk. */
  path: string
  /** Every folder it is in, from the top down. */
  within: Id[]
  /** The sender's number, as people name it on the telephone. */
  number: string
  nextInspection: Day | null
  /** The amount in euros, for a filter somebody types. */
  gross: number | null
  /** What the current version shows: for DocumentPage. null for a file that cannot be drawn. */
  paper: string | null
  file: { name: string; type: string; url: string } | null
  pages: number
  size: number
  keepUntil: Day | null
  retention: string | null
  due: boolean
  /** An older version that counts while the current one waits to be agreed; null in the normal case. */
  inForce: number | null
  /** Why it cannot go to the trash, or null. */
  kept: WhyKept
  waitingFor: string | null
}
export interface ShownStep extends Omit<Step, 'people'> {
  people: Person[]
  state: 'done' | 'now' | 'next' | 'sentBack'
}
export interface ShownRoute extends Omit<Route, 'steps'> {
  title: string
  from: string
  type: DocumentRow['type']
  amount: DocumentRow['amount']
  steps: ShownStep[]
  /** Whose turn it is; empty when it is over. */
  waiting: Person[]
  /** Their names, to be found by. */
  holders: string
  mine: boolean
  askedByName: string
  overdue: boolean
  stepNumber: number
  remindedToday: boolean
  /** The first page of what is decided, for PageThumb. */
  page: Pick<ShownDocument, 'paper' | 'file' | 'state'>
  /** Whose turn it is as one key: what the same people have stands together. Empty when it is over. */
  holder: string
  /** Sorts by who has had something longest, then by how long they have had each of theirs; `ownPile` among what I asked for. */
  pile: string
  ownPile: string
}
/** A document in the version somebody outside sees. */
export interface SharedItem {
  id: Id
  title: string
  version: number
  /** The newest one we have. */
  current: number
  page: Pick<ShownDocument, 'paper' | 'file' | 'state'>
}
export interface ShownShare extends Share {
  active: boolean
  /** The day it ended: its last one, or the one on which somebody ended it. */
  endedOn: Day | null
  byName: string
  items: SharedItem[]
  lastOpened: Moment | null
  opened: number
  /** A document in it has a newer version than the one they see. */
  outdated: { id: Id; title: string; shared: number; current: number }[]
}
export interface Shown {
  documents: ShownDocument
  routes: ShownRoute
  shares: ShownShare
  notifications: ShownNotification
}
export type Context = ContextOf<Tables, Shown>
export const today = (context: Pick<Context, 'clock'>): Day => dayOf(context.clock.now())

const pageOf = (version: Version | undefined, state: DocumentRow['state']): Pick<ShownDocument, 'paper' | 'file' | 'state'> => ({ paper: version?.paper ?? null, file: version?.file ?? null, state })

export function showDocument({ tables, clock }: Context): (row: DocumentRow) => ShownDocument {
  const now = dayOf(clock.now())
  const paths = new Map(tables.folders.map(({ id }) => [id, pathOf(tables.folders, id)]))
  const versions = new Map(tables.versions.map((version) => [version.id, version]))
  const routes = new Map(tables.routes.filter(({ state }) => state === 'open' || state === 'sentBack').map((route) => [route.document, route]))
  return (row) => {
    const version = versions.get(`${row.id}/${row.version}`)
    const partner = row.partner === null ? undefined : partnerOf(row.partner)
    const owner = personOf(row.owner).name
    const route = routes.get(row.id)
    const path = (row.folder !== null && paths.get(row.folder)) || []
    return {
      ...row,
      from: partner?.short ?? (row.state === 'incoming' ? '' : owner), fromFull: partner?.name ?? (row.state === 'incoming' ? '' : owner), ownerName: owner,
      path: path.map(({ name }) => name).join('\u00a0/ '), within: path.map(({ id }) => id), number: valueOf(row.fields, 'number') ?? '', nextInspection: valueOf(row.fields, 'nextInspection') ?? null, gross: row.amount === null ? null : row.amount / 100,
      paper: version?.paper ?? null, file: version?.file ?? null, pages: version?.paper ? sheetsOf(version.paper).length : 1, size: version?.size ?? 0,
      inForce: stillInForce(row, tables.versions),
      keepUntil: keepUntil(row, now), retention: classOf(row.type)?.id ?? null, due: isDue(row, now), kept: whyKept(row, now),
      waitingFor: route === undefined ? null : waitingFor(route).map((id) => personOf(id).name).join(', '),
    }
  }
}

export function showRoute({ tables, clock, user }: Context): (route: Route) => ShownRoute {
  const now = dayOf(clock.now())
  const documents = new Map(tables.documents.map((document) => [document.id, document]))
  const versions = new Map(tables.versions.map((version) => [version.id, version]))
  const holderOf = (route: Route): string => waitingFor(route).join('+')
  const longestIn = (routes: readonly Route[]): Map<string, Moment> => {
    const longest = new Map<string, Moment>()
    for (const route of routes) if (route.since < (longest.get(holderOf(route)) ?? '9999')) longest.set(holderOf(route), route.since)
    return longest
  }
  const open = tables.routes.filter(isOpen)
  const [longest, ownLongest] = [longestIn(open), longestIn(open.filter(({ askedBy }) => askedBy === user))]
  return (route) => {
    const at = currentStep(route)
    const holder = holderOf(route)
    const waiting = waitingFor(route)
    const document = documents.get(route.document)
    return {
      ...route,
      title: document?.title ?? '', from: document?.partner ? partnerOf(document.partner).short : personOf(document?.owner ?? '').name, type: document?.type ?? null, amount: document?.amount ?? null,
      steps: route.steps.map((step, index): ShownStep => ({ ...step, people: step.people.map(personOf), state: index < at ? 'done' : index > at ? 'next' : step.decisions.some(({ answer }) => answer === 'sentBack') ? 'sentBack' : route.state === 'open' ? 'now' : 'next' })),
      waiting: waiting.map(personOf), holders: waiting.map((id) => personOf(id).name).join(', '), mine: route.state === 'open' && waiting.includes(user), askedByName: personOf(route.askedBy).name,
      overdue: (route.state === 'open' || route.state === 'sentBack') && route.due < now, stepNumber: Math.min(at + 1, route.steps.length),
      remindedToday: route.remindedAt !== null && dayOf(route.remindedAt) === now,
      page: pageOf(versions.get(`${route.document}/${route.version}`), document?.state ?? 'filed'),
      holder, pile: `${longest.get(holder) ?? ''} ${holder} ${route.since}`, ownPile: `${ownLongest.get(holder) ?? ''} ${holder} ${route.since}`,
    }
  }
}

export function showShare({ tables, clock }: Context): (share: Share) => ShownShare {
  const now = dayOf(clock.now())
  return (share) => {
    const active = share.revokedAt === null && share.ends >= now
    const items = share.documents.flatMap(({ id, version }): SharedItem[] => {
      const document = tables.documents.find((candidate) => candidate.id === id)
      return document === undefined ? [] : [{ id, title: document.title, version, current: document.version, page: pageOf(tables.versions.find((each) => each.id === `${id}/${version}`), document.state) }]
    })
    return {
      ...share, active, endedOn: active ? null : share.revokedAt === null ? share.ends : dayOf(share.revokedAt), byName: personOf(share.by).name, lastOpened: share.visits.at(-1)?.at ?? null, opened: share.visits.length, items,
      outdated: items.filter(({ version, current }) => current > version).map(({ id, title, version, current }) => ({ id, title, shared: version, current })),
    }
  }
}

/** What stands on the page of a link: the documents in the version that is shared, and what was said about them. */
export interface SharedContent {
  title: string
  note: string
  download: boolean
  documents: Pick<ShownDocument, 'id' | 'title' | 'type' | 'version' | 'paper' | 'file' | 'size'>[]
}
export function contentOf(context: Context, id: Id): SharedContent {
  const { title, note, download, documents } = context.get('shares', id)
  return {
    title, note, download, documents: documents.map(({ id: each, version }) => {
      const row = context.tables.versions.find((candidate) => candidate.id === `${each}/${version}`)
      return { id: each, title: context.get('documents', each).title, type: context.get('documents', each).type, version, paper: row?.paper ?? null, file: row?.file ?? null, size: row?.size ?? 0 }
    }),
  }
}

export const customersOf = ({ documents }: Readonly<Tables>): Id[] => [...new Set(documents.filter(({ folder, partner }) => folder === 'contracts-customers' && partner !== null).map(({ partner }) => partner!))]

/** Documents a person can see: not in the trash, in a folder that is open to them, or on the desk. */
export function visible(context: Context): ShownDocument[] {
  const { tables, user } = context
  const closed = new Set(tables.folders.filter(({ restrictedTo, id }) => restrictedTo !== undefined && !mayOpen(tables.folders, id, user)).flatMap(({ id }) => [...below(tables.folders, id)]))
  return context.rows('documents').filter(({ trashedAt, folder }) => trashedAt === null && (folder === null || !closed.has(folder)))
}
