// From the short form a list writes to the rows the tables keep. Numbers are given at the end, in the
// order the documents came in (seed/index.ts).
import { between } from '../papers/chance'
import { at, plusDays } from '../model/time'
import type { Day, DocumentRow, Id, Moment, Route, Step, Version } from '../model/types'

export interface GivenVersion {
  number: number
  by: Id
  at: Moment
  note: string
  paper: string
  agreed?: true
}
export interface Given extends Partial<Omit<DocumentRow, 'id' | 'version' | 'arrivedAt'>> {
  /** Only for the documents a story names; the others get the next free number. */
  id?: Id
  title: string
  date: Day | null
  arrivedAt?: Moment
  paper: string
  /** More than the one version; the last is the current one. */
  versions?: GivenVersion[]
  route?: GivenRoute
}
export interface GivenRoute {
  askedBy: Id
  at: string
  due: Day
  message?: string
  steps: Step[]
  /** Since when it waits where it stands. */
  since?: string
}
export interface Made {
  document: DocumentRow
  versions: Version[]
  route: Omit<Route, 'id' | 'document'> | undefined
}

/** A decision in short: `ok('jonas', '2027-01-11 15:40')`. */
export const step = (person: Id, ...decisions: Step['decisions']): Step => ({ people: [person], rule: 'one', decisions })
export const ok = (by: Id, moment: string, comment?: string): Step['decisions'][number] => ({ by, at: at(moment), answer: 'approved', ...(comment === undefined ? {} : { comment }) })
export const back = (by: Id, moment: string, comment: string): Step['decisions'][number] => ({ by, at: at(moment), answer: 'sentBack', comment })

/** Post is opened between eight and eleven; mail comes all day. */
const arrival = (key: string, date: Day): Moment => at(`${plusDays(date, between(`${key}days`, 1, 3))} ${String(between(`${key}hour`, 8, 15)).padStart(2, '0')}:${String(between(`${key}minute`, 0, 59)).padStart(2, '0')}`)

export const arrivalOf = ({ arrivedAt, versions, paper, date }: Given): Moment => arrivedAt ?? versions?.[0]?.at ?? arrival(paper, date!)

export function make(given: Given & { id: Id }): Made {
  const { id, paper, versions, route, arrivedAt: _, date, ...rest } = given
  const arrived = arrivalOf(given)
  const owner = rest.owner ?? 'ines'
  const document: DocumentRow = {
    id, date, owner, type: null, state: rest.type === 'invoice' ? 'approved' : 'filed', folder: null, partner: null, amount: null, fields: [], tags: [], source: 'mail',
    paperCopy: null, endsOn: null, keepLonger: null, hold: null, duplicateOf: null, suggestedFolder: null, trashedAt: null,
    ...rest, arrivedAt: arrived, version: versions?.at(-1)?.number ?? 1,
  }
  const all = versions ?? [{ number: 1, by: owner, at: arrived, note: '', paper }]
  return {
    document,
    versions: all.map((version) => ({ id: `${id}/${version.number}`, document: id, size: between(`${version.paper}size`, 74_000, 890_000) * (document.source === 'scan' ? 3 : 1), ...version })),
    route: route === undefined ? undefined : routeOf(route, document.version),
  }
}

/** What a route's state and its two moments are follows from its decisions. */
function routeOf({ askedBy, at: asked, due, message = '', steps, since }: GivenRoute, version: number): Omit<Route, 'id' | 'document'> {
  const decisions = steps.flatMap(({ decisions }) => decisions)
  const last = decisions.map(({ at }) => at).sort().at(-1)
  const done = steps.every(({ rule, people, decisions }) => (rule === 'all' ? decisions.length === people.length : decisions.length > 0) && decisions.every(({ answer }) => answer === 'approved'))
  const sentBack = decisions.some(({ answer }) => answer === 'sentBack')
  return { version, askedBy, at: at(asked), due, message, steps, state: sentBack ? 'sentBack' : done ? 'done' : 'open', since: since === undefined ? (last ?? at(asked)) : at(since), finishedAt: done ? last! : null, remindedAt: null }
}
