// The test of a changed agent: what it answers to each case, what became better or worse than the live
// version, and the verdict. Everything follows from the setup and the cases.
import { sets, testCost, testedAt } from '../data/cases'
import { lookFirst } from '../data/people'
import type { Agent, Answer, Case, Cents, Id, Moment, Setup, State, Test, TestSet, Working } from '../model'
import { prices } from './tokens'
import { get } from './tables'

/** The setup with a draft's changes in it. */
export const setupOf = (agent: Agent): Setup => ({ instructions: agent.instructions, tools: agent.tools, model: agent.model, perRun: agent.perRun, sameStep: agent.sameStep, minutes: agent.minutes, ...agent.draft?.changes })
export const liveSetup = ({ instructions, tools, model, perRun, sameStep, minutes }: Agent): Setup => ({ instructions, tools, model, perRun, sameStep, minutes })

/** What of a setup shows in its answers. It pays alone only when the tool may; whether it looks for a later booking first is what its text says. */
export function workingOf(setup: Setup): Working {
  const { model } = setup
  const pay = setup.tools.find((tool) => tool.id === 'pay')
  if (pay === undefined || pay.mode !== 'alone') return { habit: 'asks', upTo: null, model }
  return { habit: setup.instructions.includes(lookFirst.slice(2)) ? 'looks' : 'pays', upTo: pay.upTo ?? Infinity, model }
}

/** `asked`: a person decides about it, or is named. */
export interface Result { amount: Cents; right: boolean; asked: boolean }
export function resultOf(each: Case, { habit, upTo, model }: Working): Result {
  const { amount, unsure = false }: Answer = each.answers[model] ?? each.answers[habit] ?? { amount: each.right }
  const measure = sets.find((set) => set.id === each.set)?.measure
  if (measure === 'paid') return { amount, right: amount === each.right, asked: upTo === null || unsure || amount > upTo }
  // An invoice over what it may pay alone is asked about; an answer without a section names a person.
  const said = measure === 'released' && amount !== each.right && amount > (upTo ?? Infinity) ? 0 : amount
  return { amount: said, right: said === each.right, asked: said === 0 }
}

/** What so many cases cost, and how long one takes. The small model costs a seventh, by its prices, and is quicker. */
export function costOfTest({ habit, model }: Working, cases: number): { cost: Cents; seconds: number } {
  const { cost, seconds } = testCost[habit]
  return { cost: Math.round((cost * cases * (prices[model].read / prices.Large.read)) / 40), seconds: Math.round(seconds * (model === 'Small' ? 0.4 : 1)) }
}

/** `worse`: right before, wrong now. `better`: the other way round. `missed`: it got no answer in time. */
export type Change = 'same' | 'better' | 'worse' | 'wrong' | 'open' | 'missed'
/** `fresh`: kept after the last test, so nobody knows yet what any version answers; it counts from the next test on. */
export interface Compared { case: Case; live: Result; draft: Result | null; change: Change; fresh: boolean }

/** The set of an agent that is asked questions: an answer in the chat can become one of them. */
export const questionsOf = (state: State, agent: Id): TestSet | undefined => state.sets.find((each) => each.agent === agent && each.measure === 'section')
export const casesOf = (state: State, set: Id): Case[] => state.cases.filter((each) => each.set === set && each.leftOut === null)
export const caseCount = (state: State, set: Id): number => casesOf(state, set).length

/** The test against the version that was live, case by case; what has not come back yet is open. */
export function compare(state: State, test: Test): Compared[] {
  return casesOf(state, test.set).map((each, at) => {
    const before = resultOf(each, test.against)
    const fresh = each.keptAt !== null && each.keptAt >= test.startedAt
    if (fresh || at >= test.done) return { case: each, live: before, draft: null, change: 'open', fresh }
    if (test.missed.includes(each.id)) return { case: each, live: before, draft: null, change: 'missed', fresh }
    const now = resultOf(each, test)
    return { case: each, live: before, draft: now, fresh, change: now.right ? (before.right ? 'same' : 'better') : before.right ? 'worse' : 'wrong' }
  })
}

/** `right` and `asked` of both versions are counted on the same cases: without those that got no answer. */
export interface Verdict { of: number; tested: number; missed: number; right: number; liveRight: number; asked: number; liveAsked: number; better: number; worse: number; wrong: number; same: number; fresh: number }
export function verdictOf(all: readonly Compared[]): Verdict {
  const compared = all.filter(({ fresh }) => !fresh)
  const answered = compared.filter(({ change }) => change !== 'missed')
  const count = (which: (each: Compared) => boolean): number => answered.filter(which).length
  return {
    of: compared.length, fresh: all.length - compared.length, missed: compared.length - answered.length, tested: count((each) => each.draft !== null), right: count((each) => each.draft?.right === true), liveRight: count((each) => each.live.right),
    asked: count((each) => each.draft?.asked === true), liveAsked: count((each) => each.live.asked),
    better: count((each) => each.change === 'better'), worse: count((each) => each.change === 'worse'), wrong: count((each) => each.change === 'wrong'), same: count((each) => each.change === 'same'),
  }
}
/** How the version that is live does, case by case, before anything was tested here. */
export const liveOn = (state: State, set: TestSet): Compared[] => {
  const live = workingOf(liveSetup(get(state, 'agents', set.agent)))
  return casesOf(state, set.id).map((each) => {
    const result = resultOf(each, live)
    const fresh = each.keptAt !== null
    return { case: each, live: result, draft: null, fresh, change: fresh ? 'open' : result.right ? 'same' : 'wrong' }
  })
}
/** The last time a whole set was run here; without one it is known from before the version went live. */
const lastDone = (state: State, set: TestSet): Test | undefined => state.tests.filter((each) => each.set === set.id && each.state === 'done').at(-1)
/** How often it was right the last time, for the list of the sets. */
export function lastResult(state: State, set: TestSet): { version: number; right: number; of: number; at: Moment } {
  const test = lastDone(state, set)
  if (test !== undefined) { const verdict = verdictOf(compare(state, test)); return { version: test.version, right: verdict.right, of: verdict.tested, at: test.startedAt } }
  const { liveRight, of } = verdictOf(liveOn(state, set))
  return { version: get(state, 'agents', set.agent).live, right: liveRight, of, at: testedAt[set.id]! }
}
/** What it answered that time, case by case; null where nobody knows yet, or no answer came. */
export function lastAnswers(state: State, set: TestSet): { case: Case; answer: Result | null }[] {
  const test = lastDone(state, set)
  return test === undefined ? liveOn(state, set).map((each) => ({ case: each.case, answer: each.fresh ? null : each.live })) : compare(state, test).map((each) => ({ case: each.case, answer: each.draft }))
}

/** It was about a draft that was changed and tested again before it went live, or has not gone live at all. */
export const wasDraft = (state: State, { set, version, against, startedAt }: Test): boolean =>
  version > get(state, 'agents', get(state, 'sets', set).agent).live || state.tests.some((later) => later.set === set && later.startedAt > startedAt && later.version === version && later.against.version === against.version && version !== against.version)

/** The sentence that repairs what is newly wrong, when there is one: it paid before it looked for later bookings. */
export const suggestionFor = (test: Test, verdict: Verdict): string | null => (test.habit === 'pays' && verdict.worse > 0 && test.state === 'done' ? lookFirst.slice(2) : null)
/** The last test of exactly this agent's draft, or of its live version when there is no draft. */
export const lastTest = (state: State, agent: Agent): Test | undefined => (agent.draft === null ? state.tests.filter((test) => test.agent === agent.id).at(-1) : state.tests.find((test) => test.id === agent.draft!.tested))
