// The reads that compute: what a view shows beside a plain list. A view asks for one of them with
// useLive(live.desk); it runs again after every change.
import type { DistinctValue } from '../../../api/runtime'
import { withoutField } from '../../../fake/query'
import { worldOf } from '../../../fake/world'
import { below, mayOpen, pathOf } from '../model/folders'
import type { Day, DocumentRow, DocumentType, Folder, Id, Moment, Note, Person, Route, SavedSearch, Tables, Version } from '../model/types'
import { personOf } from '../model/people'
import { dayOf } from '../model/time'
import { isOpen, waitingFor } from '../rules/approval'
import { checksOf, type Check } from '../rules/checks'
import { changesBetween, type Change } from '../rules/compare'
import { missingIn, type Missing } from '../rules/complete'
import { classOf, isDue, keepUntil, nextDue, retentionClasses } from '../rules/retention'
import { recordKey, recordOf, sheetsOf } from '../papers'
import { pageOfLine } from '../papers/destruction'
import { filterOf, has, hasWords, inDays, passagesOf, passagesOfBoth, plain, straight, wordsOf, type Passage } from '../rules/search'
import { tagNames } from '../seed/sharing'
import { historyOf, type HistoryEntry } from './history'
import { written } from './record'
import { contentOf, customersOf, showDocument, showRoute, today, visible, type Context, type Shown, type ShownDocument, type ShownRoute, type ShownShare } from './shown'

const { read } = worldOf<Tables, Shown>()

export interface DeskItem {
  document: ShownDocument
  task: 'approve' | 'file'
  route: ShownRoute | null
  checks: Check[]
  /** Against the version before, for a document the person knows. */
  changes: Changes | null
  /** The titles behind the ids the checks and fields name. */
  names: Record<Id, string>
}
export interface DeskData {
  items: DeskItem[]
  /** Who has the most open approvals beside the person: what an empty desk can point at. */
  next: { person: Person; count: number } | null
  /** The companies that rent places: their contracts have a folder of their own. */
  customers: Id[]
}
/** To approve first, by date; then the post in the order it came. */
export function deskRows({ tables, user }: Context): { approve: Route[]; file: Id[] } {
  const approve = tables.routes.filter((route) => route.state === 'open' && waitingFor(route).includes(user)).sort((one, other) => one.due.localeCompare(other.due))
  const file = tables.documents.filter(({ state, trashedAt, folder }) => folder === null && trashedAt === null && (state === 'incoming' || state === 'reading')).sort((one, other) => one.arrivedAt.localeCompare(other.arrivedAt))
  return { approve, file: file.map(({ id }) => id) }
}
const paperOf = (tables: Readonly<Tables>, document: Id, number: number): string | null => tables.versions.find((version) => version.document === document && version.number === number)?.paper ?? null

export interface ApprovalsData {
  open: number
  asked: number
  finished: number
  late: ShownRoute[]
  /** The one that has lain longest where it lies, of all and of those I asked for. */
  longest: Record<'open' | 'asked', ShownRoute | null>
}
export interface FolderRow extends Folder {
  /** In the folder and everything below it; null when the person may not open it. */
  count: number | null
  own: number
  /** No folder is in it and no document came from it, the trash included: it can be deleted. */
  unused: boolean
  locked: boolean
  /** Who can open it, and when they were asked to. */
  keeper: { name: string; askedAt: Moment | null } | null
  /** What a list of it has to show: a column that is the same in every row says nothing. */
  has: { types: DocumentType[]; senders: number; /** Not all of them are simply filed. */ states: boolean }
  /** What comes every month and has not been filed for one that is over, the oldest first. */
  missing: Missing[]
}
export interface SearchHit {
  document: ShownDocument
  passages: Passage[]
  /** The version that counts while the current one waits. */
  agreed?: Version | undefined
}
/** What would find something where a search finds nothing: the words without quotation marks, the same without filters, one word alone. */
export interface Instead { how: 'unquoted' | 'unfiltered' | 'alone'; q: string; documents: number }
/** Of all documents and passages that fit, the first ones. */
export interface SearchResult { q: string; searched: number; documents: number; passages: number; hits: SearchHit[]; instead: Instead[] }
export interface RetentionGroup {
  id: string
  years: number | null
  /** Whose time is over, those on hold among them. */
  documents: ShownDocument[]
  /** All of this kind that are filed. */
  filed: number
  next: { day: Day; count: number } | null
}
/** Another version of a document held against this one, or against the one before it. */
export interface Changes {
  from: number
  to: number
  list: Change[]
}
export interface ShownVersion extends Version {
  byName: string
  pages: number
  /** Against the version before; null for the first one, and where one of the two has no text. */
  changes: Changes | null
}
export interface ShownNote extends Note {
  /** By time, through all versions: what stands in its pin. */
  number: number
  byName: string
}
export interface DocumentData {
  document: ShownDocument
  /** The newest first. */
  versions: ShownVersion[]
  /** What the person has to decide about it, as it lies on the desk; null when it waits for nobody or for somebody else. */
  task: DeskItem | null
  /** The newest first. */
  routes: ShownRoute[]
  notes: ShownNote[]
  history: HistoryEntry[]
  shares: ShownShare[]
  names: Record<Id, string>
}

const titles = (context: Context, ids: (Id | undefined)[]): Record<Id, string> => Object.fromEntries(ids.flatMap((id) => {
  const row = id === undefined ? undefined : context.tables.documents.find((document) => document.id === id)
  return row === undefined ? [] : [[row.id, row.title]]
}))
/** What `to` says differently from `from`; null where one of the two has no text. */
export function changesOf(tables: Readonly<Tables>, id: Id, from: number, to: number): Changes | null {
  const [before, now] = [paperOf(tables, id, from), paperOf(tables, id, to)]
  return before === null || now === null ? null : { from, to, list: changesBetween(before, now) }
}
/** A document as it lies on the desk, with what was found out about it. */
function deskItem(context: Context): (id: Id, asked: Route | null) => DeskItem {
  const { tables } = context
  const [show, route] = [showDocument(context), showRoute(context)]
  return (id, asked) => {
    const document = show(context.get('documents', id))
    const checks = asked === null ? [] : checksOf(document, tables)
    return {
      document, checks, task: asked === null ? 'file' : 'approve', route: asked && route(asked), changes: asked && changesOf(tables, id, document.version - 1, document.version),
      names: titles(context, [...linked(document), ...checks.map(({ document }) => document)]),
    }
  }
}
const linked = (document: ShownDocument): Id[] => [...document.fields.filter(({ value }) => value.startsWith('DOC-')).map(({ value }) => value), ...(document.duplicateOf ? [document.duplicateOf] : [])]

export const reads = {
  counts: read((context) => {
    const { approve, file } = deskRows(context)
    return { desk: approve.length + file.length, trash: context.tables.documents.filter(({ trashedAt }) => trashedAt !== null).length }
  }),
  desk: read((context): DeskData => {
    const { tables, user } = context
    const { approve, file } = deskRows(context)
    const item = deskItem(context)
    const open = new Map<Id, number>()
    for (const each of tables.routes.filter(isOpen)) for (const person of waitingFor(each)) if (person !== user) open.set(person, (open.get(person) ?? 0) + 1)
    const [next] = [...open].sort(([, one], [, other]) => other - one)
    return { items: [...approve.map((asked) => item(asked.document, asked)), ...file.map((id) => item(id, null))], next: next === undefined ? null : { person: personOf(next[0]), count: next[1] }, customers: customersOf(tables) }
  }),
  /** What the head of the approvals says; `finished` counts from the first of January. */
  approvals: read((context): ApprovalsData => {
    const routes = context.rows('routes')
    const open = routes.filter(isOpen).sort((one, other) => one.since.localeCompare(other.since))
    const year = today(context).slice(0, 4)
    const finished = routes.filter(({ finishedAt }) => finishedAt !== null && dayOf(finishedAt).startsWith(year))
    const asked = open.filter(({ askedBy }) => askedBy === context.user)
    return { open: open.length, asked: asked.length, finished: finished.length, late: open.filter(({ overdue }) => overdue), longest: { open: open[0] ?? null, asked: asked[0] ?? null } }
  }),
  folders: read((context): FolderRow[] => {
    const { tables, user } = context
    const missing = missingIn(tables.documents, today(context))
    const inside = new Map<Id, DocumentRow[]>()
    const used = new Set([...tables.folders.map(({ parent }) => parent), ...tables.documents.map(({ folder }) => folder)])
    for (const document of tables.documents) if (document.folder !== null && document.trashedAt === null) inside.set(document.folder, [...inside.get(document.folder) ?? [], document])
    return tables.folders.map((folder): FolderRow => {
      const locked = !mayOpen(tables.folders, folder.id, user)
      const all = locked ? [] : [...below(tables.folders, folder.id)].flatMap((id) => inside.get(id) ?? [])
      const [keeper] = folder.restrictedTo ?? []
      return {
        ...folder, locked, own: inside.get(folder.id)?.length ?? 0, unused: !used.has(folder.id), count: locked ? null : all.length,
        keeper: keeper === undefined ? null : { name: personOf(keeper).name, askedAt: folder.askedAt ?? null },
        has: { types: [...new Set(all.flatMap(({ type }) => type ?? []))], senders: new Set(all.map(({ partner, owner }) => partner ?? owner)).size, states: all.some(({ state, hold }) => hold !== null || (state !== 'approved' && state !== 'filed')) },
        missing: locked ? [] : missing.filter((each) => each.folder === folder.id && (each.lies === undefined || mayOpen(tables.folders, each.lies.folder, user))),
      }
    })
  }),
  /** Every tag there is, in use or proposed. */
  tags: read(({ tables }) => [...new Set([...tagNames, ...tables.documents.flatMap(({ tags }) => tags)])].sort((one, other) => one.localeCompare(other))),
  /** Everything about one document. */
  document: read((context, { id }: { id: string }): DocumentData => {
    const document = context.shown('documents', id)
    const { tables } = context
    const versions = tables.versions.filter((version) => version.document === id).sort((one, other) => other.number - one.number)
    const asked = tables.routes.find((route) => route.document === id && route.state === 'open' && waitingFor(route).includes(context.user))
    return {
      document, task: asked === undefined ? null : deskItem(context)(id, asked),
      versions: versions.map((version, index) => ({
        ...version, byName: personOf(version.by).name, pages: version.paper === null ? 1 : sheetsOf(version.paper).length,
        changes: versions[index + 1] === undefined ? null : changesOf(tables, id, versions[index + 1]!.number, version.number),
      })),
      routes: context.rows('routes').filter((route) => route.document === id).sort((one, other) => other.at.localeCompare(one.at)), notes: tables.notes.filter((note) => note.document === id).sort((one, other) => one.at.localeCompare(other.at)).map((note, index) => ({ ...note, number: index + 1, byName: personOf(note.by).name })),
      history: historyOf(context, document), shares: context.rows('shares').filter(({ documents }) => documents.some((shared) => shared.id === id)), names: titles(context, linked(document)),
    }
  }),
  changes: read(({ tables }, { id, from, to }: { id: string; from: string; to: string }) => ({ id, from: Number(from), to: Number(to), changes: changesOf(tables, id, Number(from), Number(to)) })),
  /** `filter` is a filter document of the documents, as JSON; its `search` are the words. `limit`: so many documents, the counts are those of all. */
  search: read((context, { q = '', filter = '{}', order = 'best', limit = '20' }: { q?: string; filter?: string; order?: string; limit?: string }): SearchResult => {
    // Without a question there is no answer.
    const found = wordsOf(q).length === 0 && filter === '{}' ? [] : searchIn(context, q, filter)
    if (order === 'newest') found.sort((one, other) => (other.document.date ?? '').localeCompare(one.document.date ?? ''))
    return { q, searched: visible(context).length, documents: found.length, passages: found.reduce((sum, { passages }) => sum + passages.length, 0), hits: found.slice(0, Number(limit)), instead: found.length > 0 ? [] : insteadOf(context, q, filter) }
  }),
  /** How many the search would find with each value, whatever of the same field is chosen already. */
  searchFacets: read((context, { filter = '{}' }: { filter?: string }): Record<SearchFacet, DistinctValue[]> => {
    const { search: words = '', ...where } = inDays(JSON.parse(filter))
    const counted = (name: SearchFacet): DistinctValue[] => {
      const counts = new Map<string, number>()
      for (const { document: found } of searchIn(context, words, JSON.stringify(withoutField(where, name)))) for (const value of [found[name]].flat()) if (value !== null && value !== '') counts.set(value, (counts.get(value) ?? 0) + 1)
      return [...counts].map(([value, count]) => ({ value, count }))
    }
    return { type: counted('type'), state: counted('state'), from: counted('from'), within: counted('within'), tags: counted('tags') }
  }),
  savedSearches: read((context) => context.tables.searches.map((search) => ({ ...search, count: findsOf(context, search).length }))),
  retention: read((context) => {
    const [day, all] = [today(context), context.rows('documents').filter(({ folder, trashedAt }) => folder !== null && trashedAt === null)]
    const due = all.filter((document) => isDue(document, day))
    const groups = retentionClasses.flatMap(({ id, years }): RetentionGroup[] => {
      const ofClass = all.filter(({ type }) => classOf(type)?.id === id)
      const documents = ofClass.filter((document) => isDue(document, day)).sort((one, other) => (one.date ?? '').localeCompare(other.date ?? ''))
      return [{ id, years, documents, filed: ofClass.length, next: nextDue(ofClass, day) }]
    })
    const free = due.filter(({ hold }) => hold === null)
    const [size, name] = [(document: ShownDocument): number => free.filter(({ retention }) => retention === document.retention).length, (document: ShownDocument): string => `${document.retention} ${document.from} ${document.date}`]
    return {
      groups, due: due.length, held: due.length - free.length, next: nextDue(all, day), periodEnded: due.map((document) => keepUntil(document, day)!).sort().at(-1) ?? null,
      // The small classes first, where no document is like the other; what comes every month stands together, by sender.
      decide: free.sort((one, other) => size(one) - size(other) || name(one).localeCompare(name(other))),
      onHold: all.filter(({ hold }) => hold !== null).sort((one, other) => other.hold!.at.localeCompare(one.hold!.at)).map((document) => ({ ...document, heldBy: personOf(document.hold!.by) })),
      records: all.filter(({ type }) => type === 'record').sort((one, other) => other.arrivedAt.localeCompare(one.arrivedAt)).map((record) => ({ ...record, destroyed: recordOf(record.paper)?.documents.length ?? 0, by: recordOf(record.paper)?.by ?? '' })),
    }
  }),
  /** The run that goes on, with its record as far as it is written, and the last one that ended with the record it left. */
  destruction: read((context) => {
    const { destructions } = context.tables
    const last = destructions.filter(({ status }) => status !== 'running').at(-1)
    const running = destructions.find(({ status }) => status === 'running')
    const content = running && written(context, running.id)
    return { running: running && content ? { ...running, paper: recordKey({ ...content, open: true }), page: pageOfLine(content.documents.length) } : null, last: last === undefined ? null : { ...last, /* Of every run: nobody has said that the paper of an earlier one is shredded. */ shred: destructions.flatMap(({ shred }) => shred), gone: last.done - last.stayed.length, left: last.documents.length - last.done, still: last.stayed.flatMap((id) => (context.tables.documents.some((each) => each.id === id) ? [context.shown('documents', id)] : [])), paper: last.record === null ? null : context.shown('documents', last.record) } }
  }),
  /** What can be seen from outside, and which link ends first. */
  sharing: read((context) => {
    const active = context.rows('shares').filter((share) => share.active).sort((one, other) => one.ends.localeCompare(other.ends))
    return { active: active.length, ended: context.tables.shares.length - active.length, documents: new Set(active.flatMap(({ items }) => items.map(({ id }) => id))).size, next: active[0] ?? null }
  }),
  /** What somebody outside is told before the link opens: who shares, not what. */
  door: read((context, { token }: { token: string }) => {
    const share = context.rows('shares').find((each) => each.token === token)
    return share === undefined ? { state: 'unknown' as const } : { state: share.active ? 'open' as const : 'ended' as const, by: share.byName, ends: share.ends, endedOn: share.endedOn, password: share.password !== null, versions: share.documents.map(({ version }) => version).join() }
  }),
  /** The same page for whoever shares it: with what they need to get in, and not counted. */
  preview: read((context, { token }: { token: string }) => {
    const share = context.rows('shares').find((each) => each.token === token)
    return share === undefined ? null : { forWhom: share.forWhom, password: share.password, content: contentOf(context, share.id) }
  }),
  /** The names for a folder's path, from the top. */
  path: read(({ tables }, { id }: { id: string }) => pathOf(tables.folders, id)),
  unread: read(({ tables }) => ({ unread: tables.notifications.filter(({ readAt }) => readAt === null).length })),
}

type SearchFacet = 'type' | 'state' | 'from' | 'within' | 'tags'

function foundOn({ paper, title }: ShownDocument, agreed: Version | undefined, words: readonly string[]): Passage[] {
  if (paper === null || words.length === 0) return []
  return agreed?.paper ? passagesOfBoth(paper, { number: agreed.number, paper: agreed.paper }, words, title) : passagesOf(paper, words, title)
}
/** Best first: named so in the title or by its sender, then the most places, then the newest. */
export function searchIn(context: Context, query: string, filter: string): SearchHit[] {
  const words = wordsOf(query)
  const allowed = new Set(context.matching('documents', { filter }).map(({ id }) => id))
  const named = ({ document }: SearchHit): number => Number(words.length > 0 && words.every((word) => has(plain(`${document.title} ${document.from}`), word)))
  const best = ({ passages: [first] }: SearchHit): number => first?.fit ?? 0
  return visible(context).filter(({ id }) => allowed.has(id))
    .map((document) => ({ document, agreed: document.inForce === null ? undefined : context.tables.versions.find((version) => version.document === document.id && version.number === document.inForce) }))
    .filter(({ document: { title, paper }, agreed }) => hasWords(title, paper, words) || (agreed !== undefined && hasWords(title, agreed.paper, words)))
    .map(({ document, agreed }): SearchHit => ({ document, agreed, passages: foundOn(document, agreed, words) }))
    .sort((one, other) => named(other) - named(one) || best(other) - best(one) || other.passages.length - one.passages.length || (other.document.date ?? '').localeCompare(one.document.date ?? ''))
}
function insteadOf(context: Context, q: string, filter: string): Instead[] {
  const count = (how: Instead['how'], words: string, where: string): Instead => ({ how, q: words, documents: searchIn(context, words, where).length })
  const bare = straight(q).replaceAll('"', '')
  const words = wordsOf(bare)
  const tries = [
    ...(bare !== q ? [count('unquoted', bare, filter)] : []),
    ...(filter !== '{}' && words.length > 0 ? [count('unfiltered', q, '{}')] : []),
  ].filter(({ documents }) => documents > 0)
  // The rarest word says most.
  const alone = tries.length > 0 || words.length < 2 ? [] : words.map((word) => count('alone', word, filter)).filter(({ documents }) => documents > 0).sort((one, other) => one.documents - other.documents)
  return [...tries, ...alone.slice(0, 3)]
}
export const findsOf = (context: Context, { query, where }: Pick<SavedSearch, 'query' | 'where'>): SearchHit[] => searchIn(context, query, JSON.stringify(filterOf(where, today(context))))

export type RetentionData = ReturnType<(typeof reads)['retention']>
export type DestructionData = ReturnType<(typeof reads)['destruction']>
export type DoorData = ReturnType<(typeof reads)['door']>
