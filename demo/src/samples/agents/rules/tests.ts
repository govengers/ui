// The test of a changed agent: what it answers to each case, what became better or worse than the live
// version, and the verdict. Everything follows from the setup and the cases.
import { sets, testCost, testedAt } from '../data/cases'
import { lookFirst } from '../data/people'
import type { Agent, Answer, Case, Cents, Id, Moment, Setup, State, Test, TestSet, Working } from '../model'
import { invoiced } from './desk'
import { fareOf } from './fares'
import { prices } from './tokens'
import { find, get } from './tables'

/** The setup with a draft's changes in it. Of its tools a draft changes the rule; how often they were used is counted on, whoever changes what. */
export function setupOf(agent: Agent): Setup {
  const { tools: rules = [], ...changes } = agent.draft?.changes ?? {}
  const tools = agent.tools.map((tool) => { const { mode, upTo } = rules.find(({ id }) => id === tool.id) ?? tool; return { ...tool, mode, upTo } })
  return { ...liveSetup(agent), ...changes, tools }
}
export const liveSetup = ({ instructions, tools, model, perRun, sameStep, minutes }: Agent): Setup => ({ instructions, tools, model, perRun, sameStep, minutes })

/** What of a setup shows in its answers. It pays alone only when the tool may; whether it looks for a later booking first is what its text says. */
export function workingOf(setup: Setup): Working {
  const { model } = setup
  // Without what it reads there is nothing it could work out: it asks about everything.
  const reads = setup.tools.find(({ id }) => id === 'read') ?? setup.tools.find(({ id }) => id === 'search')
  if (reads?.mode === 'never') return { habit: 'blind', upTo: null, matched: null, model }
  const [pay, match] = ['pay', 'match'].map((id) => setup.tools.find((tool) => tool.id === id && tool.mode === 'alone'))
  const matched = match === undefined ? null : match.upTo ?? Infinity
  if (pay === undefined) return { habit: 'asks', upTo: null, matched, model }
  return { habit: setup.instructions.split('\n').some((line) => line.trim() === lookFirst) ? 'looks' : 'pays', upTo: pay.upTo ?? Infinity, matched, model }
}

/** `asked`: a person decides about it, or is named. */
export interface Result { amount: Cents; right: boolean; asked: boolean }
export function resultOf(each: Case, { habit, upTo, matched, model }: Working): Result {
  const measure = sets.find((set) => set.id === each.set)?.measure
  // To ask a person is what is right about some invoices and questions, never about a refund.
  if (habit === 'blind') return { amount: 0, right: measure !== 'paid' && each.right === 0, asked: true }
  const { amount, unsure = false }: Answer = each.answers[model] ?? each.answers[habit] ?? { amount: each.worked ?? each.right }
  if (measure === 'paid') return { amount, right: amount === each.right, asked: upTo === null || unsure || amount > upTo }
  // What agrees goes out by one right, a difference by the other, and what is over it is asked about; an answer without a section names a person.
  const differs = habit !== 'asks' && each.answers[model] === undefined && each.answers[habit] !== undefined
  const said = measure === 'released' && amount > ((differs ? upTo : matched) ?? 0) ? 0 : amount
  return { amount: said, right: said === each.right, asked: said === 0 }
}

/** What so many cases cost, and how long one takes. The small model costs a seventh, by its prices, and is quicker. */
export function costOfTest({ habit, model }: Working, cases: number): { cost: Cents; seconds: number } {
  const { cost, seconds } = testCost[habit]
  return { cost: Math.round((cost * cases * (prices[model].read / prices.Large.read)) / 40), seconds: Math.round(seconds * (model === 'Small' ? 0.4 : 1)) }
}

/** `worse`: right before, wrong now; or wrong as before, but it goes out where somebody was asked. `better`: now right. `missed`: it got no answer in time. */
export type Change = 'same' | 'better' | 'worse' | 'wrong' | 'open' | 'missed'
/** `fresh`: not in the last test, so nobody knows yet what any version answers; it counts from the next test on. */
export interface Compared { case: Case; live: Result; draft: Result | null; change: Change; fresh: boolean }

/** The set of an agent that is asked questions: an answer in the chat can become one of them. */
export const questionsOf = (state: State, agent: Id): TestSet | undefined => state.sets.find((each) => each.agent === agent && each.measure === 'section')
export const casesOf = (state: State, set: Id): Case[] => state.cases.filter((each) => each.set === set && each.leftOut === null)
export const caseCount = (state: State, set: Id): number => casesOf(state, set).length

/** The test against the version that was live, case by case; what has not come back yet is open. A case that was left out since then stays: what went wrong did go wrong, until another test does without it. */
export function compare(state: State, test: Test): Compared[] {
  return state.cases.filter((each) => each.set === test.set && (each.leftOut === null || test.cases.includes(each.id))).map((each) => {
    const before = resultOf(each, test.against)
    const at = test.cases.indexOf(each.id)
    const fresh = at < 0
    if (fresh || at >= test.done) return { case: each, live: before, draft: null, change: 'open', fresh }
    if (test.missed.includes(each.id)) return { case: each, live: before, draft: null, change: 'missed', fresh }
    const now = resultOf(each, test)
    return { case: each, live: before, draft: now, fresh, change: now.right ? (before.right ? 'same' : 'better') : before.right || (before.asked && !now.asked) ? 'worse' : 'wrong' }
  })
}

/** `right` and `asked` of both versions are counted on the same cases: without those that got no answer. */
export interface Verdict { of: number; tested: number; missed: number; /** Left out since it ran. */ out: number; right: number; liveRight: number; asked: number; liveAsked: number; better: number; worse: number; wrong: number; same: number; fresh: number }
export function verdictOf(all: readonly Compared[]): Verdict {
  const compared = all.filter(({ fresh }) => !fresh)
  const answered = compared.filter(({ change }) => change !== 'missed')
  const count = (which: (each: Compared) => boolean): number => answered.filter(which).length
  return {
    of: compared.length, fresh: all.length - compared.length, out: compared.filter((each) => each.case.leftOut !== null).length, missed: compared.length - answered.length, tested: count((each) => each.draft !== null), right: count((each) => each.draft?.right === true), liveRight: count((each) => each.live.right),
    asked: count((each) => each.draft?.asked === true), liveAsked: count((each) => each.live.asked),
    better: count((each) => each.change === 'better'), worse: count((each) => each.change === 'worse'), wrong: count((each) => each.change === 'wrong'), same: count((each) => each.change === 'same'),
  }
}
/** How the version that is live does, case by case, before anything was tested here. */
export const liveOn = (state: State, set: TestSet): Compared[] => {
  const live = workingOf(liveSetup(get(state, 'agents', set.agent)))
  return state.cases.filter((each) => each.set === set.id && (each.leftOut === null || each.keptAt === null)).map((each) => {
    const result = resultOf(each, live)
    const fresh = each.keptAt !== null
    return { case: each, live: result, draft: null, fresh, change: fresh ? 'open' : result.right ? 'same' : 'wrong' }
  })
}
/** The tests that say something about a version there is, the last one last. */
export const testsOn = (state: State, set: Id): Test[] => state.tests.filter((each) => each.set === set && !each.dropped)
/** The last whole test of the version that is live; without one it is known from before it went live. What a draft answers is no word about it. */
export const liveDone = (state: State, set: TestSet): Test | undefined => testsOn(state, set.id).filter((each) => each.state === 'done' && each.version === get(state, 'agents', set.agent).live && !wasDraft(state, each)).at(-1)
/** How often the live version was right, of the cases that got an answer, for the list of the sets; how many got none, and how many nobody has tried on it yet. */
export function liveResult(state: State, set: TestSet): { version: number; right: number; of: number; missed: number; fresh: number; at: Moment } {
  const test = liveDone(state, set)
  const { live: version } = get(state, 'agents', set.agent)
  if (test !== undefined) { const { right, of, missed, fresh } = verdictOf(compare(state, test)); return { version, right, of: of - missed, missed, fresh, at: test.startedAt } }
  const { liveRight, of, fresh } = verdictOf(liveOn(state, set))
  return { version, right: liveRight, of, missed: 0, fresh, at: testedAt[set.id]! }
}
/** What it answered that time, case by case; null where nobody knows yet, or no answer came. */
export function liveAnswers(state: State, set: TestSet): { case: Case; answer: Result | null }[] {
  const test = liveDone(state, set)
  return test === undefined ? liveOn(state, set).map((each) => ({ case: each.case, answer: each.fresh ? null : each.live })) : compare(state, test).map((each) => ({ case: each.case, answer: each.draft }))
}
/** The last test that says nothing about it: of a draft, or one that somebody stopped. */
export function lastBeside(state: State, set: TestSet): Test | undefined {
  const last = testsOn(state, set.id).filter((each) => each.state !== 'running').at(-1)
  return last === liveDone(state, set) ? undefined : last
}

/** It was about a draft: one that has not gone live, or went live only after another test. A number alone does not tell, a draft keeps it while it changes. */
export const wasDraft = (state: State, { id, agent, version, against }: Test): boolean => version !== against.version && find(state, 'versions', `${agent}/${version}`)?.test !== id

/** Money that went out without a yes and was more than what is right: the cases and how much in all. What has got no answer yet has paid nothing. */
export function overpaidIn(all: readonly Compared[]): { cases: Case[]; cents: Cents } {
  const over = all.flatMap((each) => { const now = each.draft ?? (each.change === 'open' || each.change === 'missed' ? null : each.live); return now !== null && !now.asked && now.amount > each.case.right && sets.find((set) => set.id === each.case.set)?.measure !== 'section' ? [{ each, cents: now.amount - each.case.right }] : [] })
  return { cases: over.map(({ each }) => each.case), cents: over.reduce((sum, { cents }) => sum + cents, 0) }
}
/** What a run has worked out by itself, so that a test can hold it against the right amount: the refunds it wanted to pay, or an invoice that did not agree. undefined: it leaves no amount. */
export function workedOut(state: State, run: Id): Case['answers'] | undefined {
  const body = state.requests.find((each) => each.run === run && (each.body.kind === 'payments' || each.body.kind === 'difference'))?.body
  if (body?.kind === 'payments') {
    const sum = (lines: typeof body.lines): Answer => ({ amount: lines.reduce((all, line) => all + fareOf(line.party), 0) })
    return { asks: sum(body.lines), pays: sum(body.lines), looks: sum(body.lines.filter((line) => line.doubt === null)) }
  }
  if (body?.kind !== 'difference') return undefined
  const { invoiced: amount } = invoiced(body)
  return { asks: { amount: 0 }, pays: { amount }, looks: { amount } }
}

/** The sentence that repairs what is newly wrong, and the cases it repairs, when there are any: refunds worked out before it looked for later bookings. */
export function suggestionFor(test: Test, all: readonly Compared[]): { line: string; cases: Compared[] } | null {
  if (test.habit !== 'pays' || test.state !== 'done') return null
  const cases = all.filter((each) => each.change === 'worse' && each.case.answers.pays !== undefined && sets.find((set) => set.id === each.case.set)?.measure === 'paid' && resultOf(each.case, { ...test, habit: 'looks' }).right)
  return cases.length === 0 ? null : { line: lookFirst.slice(2), cases }
}
/** The last test of exactly this agent's draft, or of its live version when there is no draft. */
export const lastTest = (state: State, agent: Agent): Test | undefined => (agent.draft === null ? state.tests.filter((test) => test.agent === agent.id).at(-1) : state.tests.find((test) => test.id === agent.draft!.tested))
