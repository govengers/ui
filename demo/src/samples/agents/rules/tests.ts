// The test of a changed agent: what it answers to each case, what became better or worse than the live
// version, and the verdict. Everything follows from the setup and the cases.
import { lookFirst, payAlone } from '../data/people'
import type { Agent, Answer, Case, Cents, Habit, Id, Setup, State, Test } from '../model'

/** The setup with a draft's changes in it. */
export const setupOf = (agent: Agent): Setup => ({ instructions: agent.instructions, tools: agent.tools, model: agent.model, perRun: agent.perRun, sameStep: agent.sameStep, minutes: agent.minutes, ...agent.draft?.changes })
export const liveSetup = ({ instructions, tools, model, perRun, sameStep, minutes }: Agent): Setup => ({ instructions, tools, model, perRun, sameStep, minutes })

/** How it works on the refund cases. It pays alone only when both the tool may and the text says so or the tool names a limit. */
export function habitOf(setup: Setup): { habit: Habit; upTo: Cents | null } {
  const pay = setup.tools.find((tool) => tool.id === 'pay')
  if (pay === undefined || pay.mode !== 'alone') return { habit: 'asks', upTo: null }
  return { habit: setup.instructions.includes(lookFirst.slice(2)) ? 'looks' : 'pays', upTo: pay.upTo ?? Infinity }
}
export const saysAlone = (setup: Setup): boolean => setup.instructions.includes(payAlone.slice(2))

export interface Result { amount: Cents; right: boolean; asked: boolean }
export function resultOf(each: Case, { habit, upTo }: { habit: Habit; upTo: Cents | null }): Result {
  const { amount, unsure = false }: Answer = each.answers[habit] ?? { amount: each.right }
  return { amount, right: amount === each.right, asked: upTo === null || unsure || amount > upTo }
}

/** `worse`: right before, wrong now. `better`: the other way round. */
export type Change = 'same' | 'better' | 'worse' | 'wrong' | 'open'
export interface Compared { case: Case; live: Result; draft: Result | null; change: Change }

export const casesOf = (state: State, set: Id): Case[] => state.cases.filter((each) => each.set === set && each.leftOut === null)
export const caseCount = (state: State, set: Id): number => casesOf(state, set).length

/** The test against the version that was live, case by case; what has not come back yet is open. */
export function compare(state: State, test: Test): Compared[] {
  return casesOf(state, test.set).map((each, at) => {
    const before = resultOf(each, test.against)
    if (at >= test.done) return { case: each, live: before, draft: null, change: 'open' }
    const now = resultOf(each, test)
    return { case: each, live: before, draft: now, change: now.right ? (before.right ? 'same' : 'better') : before.right ? 'worse' : 'wrong' }
  })
}

export interface Verdict { of: number; tested: number; right: number; liveRight: number; asked: number; liveAsked: number; better: number; worse: number; wrong: number; same: number }
export function verdictOf(compared: readonly Compared[]): Verdict {
  const count = (which: (each: Compared) => boolean): number => compared.filter(which).length
  return {
    of: compared.length, tested: count((each) => each.draft !== null), right: count((each) => each.draft?.right === true), liveRight: count((each) => each.live.right),
    asked: count((each) => each.draft?.asked === true), liveAsked: count((each) => each.live.asked),
    better: count((each) => each.change === 'better'), worse: count((each) => each.change === 'worse'), wrong: count((each) => each.change === 'wrong'), same: count((each) => each.change === 'same'),
  }
}
/** The sentence that repairs what is newly wrong, when there is one: it paid before it looked for later bookings. */
export const suggestionFor = (test: Test, verdict: Verdict): string | null => (test.habit === 'pays' && verdict.worse > 0 && test.state === 'done' ? lookFirst.slice(2) : null)
/** The last test of exactly this agent's draft, or of its live version when there is no draft. */
export const lastTest = (state: State, agent: Agent): Test | undefined => (agent.draft === null ? state.tests.filter((test) => test.agent === agent.id).at(-1) : state.tests.find((test) => test.id === agent.draft!.tested))
