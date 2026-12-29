// The money of a month: added up from the runs and the tests, by day and by agent, with the pace.
import type { Agent, Cents, Id, Moment, Run, State, Test } from '../model'
import { addDays, daysInMonth, startOfDay, startOfMonth } from './time'

const sum = (all: readonly number[]): number => all.reduce((total, each) => total + each, 0)

/** What was charged for: a run or a test, on the day it started. */
export interface Item { agent: Id; at: Moment; cents: Cents; run: Run | null; test: Test | null }
/** `late`: the provider has not reported today yet, so they end with yesterday. */
export function itemsOf(state: State, now: Moment, late = false): Item[] {
  const from = startOfMonth(now)
  return [
    ...state.runs.map((run) => ({ agent: run.agent, at: run.startedAt, cents: run.cost, run, test: null })),
    ...state.tests.map((test) => ({ agent: test.agent, at: test.startedAt, cents: test.cost, run: null, test })),
  ].filter((item) => item.at >= from && (!late || item.at < startOfDay(now)))
}

export interface AgentCosts {
  agent: Agent
  spent: Cents
  budget: Cents
  /** One amount per day, from the 1st until the last day that is known. */
  days: Cents[]
  results: number
  perResult: Cents | null
  /** Where the month ends at the pace of the full days so far. */
  pace: Cents
  /** The day the budget was used up, or will be at that pace; null when it lasts. */
  reached: Moment | null
}
export interface Costs { spent: Cents; budget: Cents; pace: Cents; days: Cents[]; day: number; of: number; agents: AgentCosts[]; runs: number }

/** The full days before today, carried on to the end of the month; never less than what is spent by now. */
const paceOf = (days: readonly Cents[], full: readonly Cents[], of: number): Cents => Math.max(sum(days), full.length === 0 ? 0 : Math.round((sum(full) / full.length) * of))

/** The day a budget is used up: the one on which that happened, else the one it comes to at the pace of the full days. */
export function reachedOn(days: readonly Cents[], budget: Cents, now: Moment): Moment | null {
  const [from, today] = [startOfMonth(now), new Date(now).getDate()]
  let left = budget
  for (const [at, cents] of days.entries()) {
    left -= cents
    if (left <= 0) return addDays(from, at)
  }
  const perDay = today < 2 ? 0 : sum(days.slice(0, today - 1)) / (today - 1)
  const day = perDay === 0 ? Infinity : Math.max(today, Math.ceil(budget / perDay))
  return day > daysInMonth(now) ? null : addDays(from, day - 1)
}
/** What there is to say about a budget: it is used up, it will be before the month ends, or it lasts. */
export const fateOf = (spent: Cents, budget: Cents, reached: Moment | null): 'used' | 'reached' | 'pace' => (spent >= budget ? 'used' : reached === null ? 'pace' : 'reached')

/** `late`: the provider has not reported today yet, so the sums and the days end with yesterday. */
export function costsOf(state: State, now: Moment, late = false): Costs {
  const items = itemsOf(state, now, late)
  const today = new Date(now).getDate()
  const known = late ? today - 1 : today
  const of = daysInMonth(now)
  const from = startOfMonth(now)
  const full = (days: readonly Cents[]): readonly Cents[] => days.slice(0, today - 1)
  const starts = Array.from({ length: today + 1 }, (_, day) => addDays(from, day))
  const agents = state.agents.map((agent): AgentCosts => {
    const own = items.filter((item) => item.agent === agent.id)
    const days = Array.from({ length: known }, (_, day) => sum(own.filter((item) => item.at >= starts[day]! && item.at < starts[day + 1]!).map((item) => item.cents)))
    const spent = sum(days)
    const results = sum(own.map((item) => item.run?.results ?? 0))
    return { agent, spent, budget: agent.budget, days, results, perResult: results === 0 ? null : Math.round(spent / results), pace: paceOf(days, full(days), of), reached: reachedOn(days, agent.budget, now) }
  })
  const days = Array.from({ length: known }, (_, day) => sum(agents.map((agent) => agent.days[day]!)))
  return {
    spent: sum(days), budget: sum(agents.map((agent) => agent.budget)), pace: paceOf(days, full(days), of), days, day: today, of,
    agents: agents.sort((left, right) => right.spent - left.spent), runs: items.filter((item) => item.run !== null).length,
  }
}

/** What stands out this month: single dear runs, and agents whose budget does not last at their pace. */
export function standsOut(state: State, now: Moment, late = false): { dear: { run: Run; share: number }[]; over: { agent: Agent; spent: Cents; budget: Cents; reached: Moment }[] } {
  const costs = costsOf(state, now, late)
  const dear = itemsOf(state, now, late).flatMap(({ run }) => (run !== null && run.cost > costs.spent * 0.05 ? [run] : [])).sort((left, right) => right.cost - left.cost)
  return { dear: dear.map((run) => ({ run, share: run.cost / costs.spent })), over: costs.agents.flatMap(({ agent, spent, budget, reached }) => (reached === null ? [] : [{ agent, spent, budget, reached }])) }
}
/** How the pace goes with the budget: it does not last, it only just does, or there is nothing to say. */
export const strainOf = (pace: Cents, budget: Cents): 'over' | 'tight' | undefined => (pace > budget ? 'over' : pace > budget * 0.9 ? 'tight' : undefined)
/** The middle of the days before today, to hold a dear one against; today is not over and does not count. */
export function ordinaryDay(days: readonly Cents[], today: number): Cents {
  const full = days.slice(0, today - 1).sort((left, right) => left - right)
  return full[Math.floor(full.length / 2)] ?? 0
}

/** What a limit per run would have done this month. */
export function stoppedBy(state: State, agent: Id | null, limit: Cents, now: Moment): { runs: Run[]; of: number } {
  const all = state.runs.filter((run) => run.startedAt >= startOfMonth(now) && run.startedAt < startOfDay(now) + 86_400_000)
  return { runs: all.filter((run) => (agent === null || run.agent === agent) && run.cost > limit), of: all.length }
}
