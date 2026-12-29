// What keeps a run from simply going on: a limit of its agent that it has gone over or would go over with its next
// step, and a step it may not do without a yes. It rests with everything it has in line, keeps what it has done, and asks.
import { request } from '../data/requests'
import type { Cents, Id, Moment, PlanStep, Request, Run, State } from '../model'
import { overLimit, repeatedIn, type Limit } from '../rules/limits'
import { over, rightTo } from '../rules/rights'
import { isWorking, turn } from '../rules/runs'
import { add, find, get, nextId } from '../rules/tables'
import { count, euros, titleOf } from '../rules/words'

/** What the next step costs, what it cannot be done without, and what it is about in money. */
export interface Ahead { step: PlanStep; cents: Cents; needs?: Id | undefined; amounts?: readonly Cents[] | undefined }

type Asked = Pick<Request, 'short' | 'title' | 'lead' | 'rule' | 'tool'> & { on: string }
function ask(state: State, { id, title, plan, line, progress }: Run, at: Moment, { on, ...words }: Asked, about: { limit: Limit } | { step: Id }, says: string): State {
  const asked = add(state, 'requests', request({
    ...words, id: nextId(state, 'requests', 'A-'), run: id, askedAt: at,
    did: `Did ${plan.filter((step) => step.state === 'done').length} of the ${plan.length} steps of its plan. It was at: ${line || title}.`,
    body: {
      kind: 'question', ...about, note: '',
      options: [
        { id: 'on', label: 'limit' in about ? 'Go on this once' : 'Yes, do it', effect: on },
        { id: 'stop', label: 'Stop it here', effect: 'What it has done so far stays. You can still let it go on later.' },
      ],
    },
  }))
  return turn(asked, id, 'yours', says, at, { progress, ...('limit' in about ? { limit: 'asked' as const } : { asks: about.step }) })
}

/** Its sentence for a limit: how far it is, and what the next step would add. */
function limitLead(state: State, run: Run, { limit, value, most }: NonNullable<ReturnType<typeof overLimit>>, ahead: Ahead | undefined): string {
  if (limit === 'minutes') return `It has worked for more than ${count(most, ['minute', 'minutes'])}, its limit.`
  if (limit === 'sameStep') return `It has begun "${repeatedIn(state, run.id)}" ${value} times, its limit is ${most}.`
  return value > most || ahead === undefined ? `It has cost ${euros(value)}, its limit is ${euros(most)}.` : `It has cost ${euros(value)}, and "${ahead.step.text}" costs about ${euros(ahead.cents)} more. Its limit is ${euros(most)}.`
}
function atLimit(state: State, run: Run, at: Moment, ahead?: Ahead): State | undefined {
  if (run.limit !== undefined) return undefined
  const reached = overLimit(state, run, at, ahead?.cents ?? 0)
  if (reached === undefined) return undefined
  const where = reached.value > reached.most ? 'Over its limit' : 'At its limit'
  return ask(state, run, at, {
    tool: null, short: `${where}: ${run.title}`, title: `Decide whether "${run.title}" goes on`, lead: limitLead(state, run, reached, ahead), rule: 'It stops at a limit and asks.',
    on: 'It takes up its work where it was. The limit stays for the next run.',
  }, { limit: reached.limit }, `${where}, waits for you`)
}

/** After everything a run does: what it has cost or how long it has worked may be over a limit now. */
export function guard(state: State, id: Id | null, at: Moment): State {
  const run = find(state, 'runs', id)
  return run === undefined || !isWorking(run) ? state : atLimit(state, run, at) ?? state
}

/** Before the next step of its plan: the state in which it asks, or undefined when it may do it. */
export function mayNot(state: State, id: Id, at: Moment, ahead: Ahead): State | undefined {
  const run = get(state, 'runs', id)
  const limited = atLimit(state, run, at, ahead)
  if (limited !== undefined) return limited
  const { step: { id: step, text }, amounts = [] } = ahead
  const tool = rightTo(state, run, ahead.needs)
  if (tool === undefined || run.may?.includes(step)) return undefined
  const dear = over(tool, amounts)
  if (tool.mode === 'never' || (tool.mode === 'alone' && dear.length === 0)) return undefined
  const about = titleOf(run.title, 60)
  const upTo = tool.mode === 'alone' ? euros(tool.upTo!) : undefined
  return ask(state, run, at, {
    tool: tool.id, short: `${text}: ${about}`, title: `Decide about "${text}"`,
    lead: upTo === undefined ? `"${about}" has come so far. The next step is "${text}".` : `${dear.length} of ${amounts.length} ${dear.length === 1 ? 'is' : 'are'} over ${upTo}: ${dear.map(euros).join(', ')}.`,
    rule: upTo === undefined ? `"${tool.name}" stands on Asks.` : `"${tool.name}" stands on Alone up to ${upTo}.`, on: 'It does this step and works to its end.',
  }, { step }, `Waits for your yes: ${text}`)
}
