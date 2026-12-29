// The Desk: whose turn it is. One list in three groups, worked out from the runs and the requests.
import type { Agent, Cents, Id, Moment, RefundLine, Request, Run, State } from '../model'
import { fareOf, kept, sumOf } from './fares'
import { isOver, isWorking } from './runs'
import { get } from './tables'
import { day, startOfDay } from './time'

export interface DeskRow {
  /** The request's id in Your turn, the run's in the others. */
  id: Id
  /** The same before and after an answer: a run that was answered goes on under its request, so its row travels. */
  key: Id
  run: Run
  agent: Agent
  request: Request | null
  title: string
  amount: Cents | null
}
export interface Desk { yours: DeskRow[]; working: DeskRow[]; finished: DeskRow[] }

/** The bookings a yes was a yes to, whatever has become of a payment since; before it, those that are still in. */
export const agreed = ({ lines, approved }: Extract<Request['body'], { kind: 'payments' }>): RefundLine[] => (approved === undefined ? kept(lines) : lines.filter(({ id }) => approved.includes(id)).map((line) => ({ ...line, choice: 'pay' })))
/** What a request is about in money; null when it is not about money. */
export function amountOf({ body }: Request): Cents | null {
  if (body.kind === 'payments') return sumOf(agreed(body))
  if (body.kind === 'difference') return invoiced(body).invoiced
  return null
}
/** Order against invoice, in cents. */
export function invoiced(body: Extract<Request['body'], { kind: 'difference' }>): { ordered: Cents; invoiced: Cents; more: Cents; share: number } {
  const product = (of: 'ordered' | 'invoiced'): Cents => Math.round(body.fields.reduce((all, field) => all * field[of], 1) * 100)
  const [ordered, billed] = [product('ordered'), product('invoiced')]
  return { ordered, invoiced: billed, more: billed - ordered, share: (billed - ordered) / ordered }
}
/** `{n}` in a title is the number of refunds that are in. */
export const wordsOf = (request: Request, text: string): string => (request.body.kind === 'payments' ? text.replace('{n}', String(agreed(request.body).length)) : text)

export const isPending = (request: Request): boolean => request.state === 'pending'
/** How many questions of a run are still open, and the sentence about them behind what it has just done. */
export const waitingOf = (state: State, run: Id): number => state.requests.filter((request) => request.run === run && isPending(request)).length
export const still = (line: string, waits: number): string => `${line.replace(/\.$/, '')}, ${waits} still ${waits === 1 ? 'waits' : 'wait'} for you`
/** The most urgent of what a run waits for; the next ones follow on the Desk. */
export const toDecide = (state: State, run: Id): Request | undefined => state.requests.filter((request) => request.run === run && isPending(request)).sort(byDue)[0]
/** By the time it is due; what has no time comes last, the oldest first. */
export const byDue = (left: Request, right: Request): number => (left.due ?? Infinity) - (right.due ?? Infinity) || left.askedAt - right.askedAt

export function deskOf(state: State, now: Moment): Desk {
  const agents = new Map(state.agents.map((agent) => [agent.id, agent]))
  const row = (run: Run, request: Request | null = null): DeskRow => ({
    id: request?.id ?? run.id, key: (request ?? answeredOf(state, run.id))?.id ?? run.id, run, agent: agents.get(run.agent)!, request,
    title: request === null ? run.title : wordsOf(request, request.short), amount: request === null ? null : amountOf(request),
  })
  const recent = startOfDay(now) - day
  return {
    yours: state.requests.filter(isPending).sort(byDue).map((request) => row(get(state, 'runs', request.run), request)),
    working: state.runs.filter(isWorking).sort((left, right) => left.startedAt - right.startedAt).map((run) => row(run)),
    // What ended since yesterday morning, the newest first; the small ones of the month are in Search and on their agent.
    finished: state.runs.filter((run) => isOver(run) && run.since >= recent + 9 * 3_600_000 && run.startedAt >= recent + 9 * 3_600_000).sort((left, right) => right.since - left.since).map((run) => row(run)),
  }
}
/** What a run asked last and somebody has answered. */
export const answeredOf = (state: State, run: Id): Request | undefined =>
  state.requests.filter((request) => request.run === run && !isPending(request)).reduce<Request | undefined>((last, each) => (last !== undefined && last.decidedAt! > each.decidedAt! ? last : each), undefined)

/** Since when the agent had worked when it asked: the start, or the last time it got an answer. */
export function workedFrom({ startedAt, before }: Run, { askedAt }: Request): Moment {
  const yours = before.map((each, at) => (each.state === 'yours' || each.state === 'stuck' ? at : -1)).filter((at) => at >= 0 && (before[at + 1]?.from ?? askedAt) < askedAt).at(-1)
  return yours === undefined ? startedAt : before[yours + 1]!.from
}
export const yourTurn = (state: State): number => state.requests.filter(isPending).length

const bare = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}:]+/gu, ' ').trim()
/** The answer somebody has typed instead of pressing it. */
export const optionOf = ({ options }: Extract<Request['body'], { kind: 'question' }>, words: string): (typeof options)[number] | undefined => options.find(({ label }) => bare(label) === bare(words))

/** What somebody has in hand when they look for a request: the number of a booking, of an invoice, of a trailer, or a name. */
export function namesIn({ id, body }: Request): string[] {
  switch (body.kind) {
    case 'payments': return [id, body.sailing, ...body.lines.flatMap((line) => [line.id, line.guest])]
    case 'difference': return [id, body.supplier, body.invoice, body.order]
    case 'account': return [id, body.supplier, body.before]
    case 'scan': return [id, body.trailer, body.haulier]
    case 'review': return [id, ...body.files.map(({ name }) => name)]
    case 'restart': return [id, body.what]
    default: return [id]
  }
}

/** Pending payment lines nobody has decided about yet. */
export const openLines = (request: Request): string[] => (request.body.kind === 'payments' ? request.body.lines.filter((line) => line.choice === 'open').map((line) => line.id) : [])
