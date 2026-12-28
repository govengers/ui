// The month that is looked at, a single day of it, and the agent that is open: all of it in the address.
import { computed, type ComputedRef, type WritableComputedRef } from 'vue'
import { textIn, useAddress } from '../../../../../ui/address'
import { dayOf, type Day } from '../../../../../ui/dates'
import { isPeriod, type Period } from '../../../../../ui/blocks/PeriodPicker/period'
import { agents as seeded, october } from '../data/people'
import type { Agent, Cents, Id, Run } from '../model'
import { useWords } from '../parts/words'
import { costsOf, standsOut, type Costs } from '../rules/costs'
import { find } from '../rules/tables'
import { addDays, startOfDay, startOfMonth } from '../rules/time'
import { useStore } from '../store'

/** One line of the table, for a month, a month before, or a day. */
export interface CostRow {
  id: Id
  agent: Agent
  spent: Cents
  /** null: not known for this month. */
  budget: Cents | null
  pace: Cents | null
  results: number | null
  perResult: Cents | null
  /** Of a single day. */
  runs: Run[]
}
export interface OpenCosts {
  month: WritableComputedRef<Period>
  current: ComputedRef<Period>
  isNow: ComputedRef<boolean>
  /** Before the first agent began. */
  before: ComputedRef<boolean>
  /** There is no agent yet that could cost anything. */
  unused: ComputedRef<boolean>
  day: WritableComputedRef<Day | null>
  open: WritableComputedRef<Id | undefined>
  costs: ComputedRef<Costs>
  spent: ComputedRef<Cents>
  budget: ComputedRef<Cents>
  rows: ComputedRef<CostRow[]>
  out: ComputedRef<ReturnType<typeof standsOut>>
}
/** The first agent began on 5 October; from that month only the sums are kept. */
export const firstMonth: Period = '2026-10'
export const lastMonth: Cents = Object.values(october.spent).reduce((sum, spent) => sum + spent, 0)

/** `late`: today is not in it yet. */
export function useCosts(late: () => boolean): OpenCosts {
  const { state } = useStore()
  const { now } = useWords()
  const { query, write } = useAddress()
  const current = computed<Period>(() => dayOf(now.value).slice(0, 7))
  const month = computed<Period>({
    get: () => { const given = textIn(query.value, 'month'); return isPeriod(given) && given.length === 7 && given <= current.value ? given : current.value },
    set: (next) => write({ month: next === current.value ? undefined : next, day: undefined }),
  })
  const isNow = computed(() => month.value === current.value)
  const costs = computed(() => costsOf(state.value, now.value.getTime(), late()))
  const from = computed(() => startOfMonth(now.value.getTime()))
  const day = computed<Day | null>({
    get: () => { const given = textIn(query.value, 'day'); const at = Number(given?.slice(8)); return isNow.value && given?.startsWith(current.value) && at >= 1 && at <= costs.value.days.length ? given : null },
    set: (next) => write({ day: next ?? undefined }),
  })
  const open = computed<Id | undefined>({ get: () => find(state.value, 'agents', textIn(query.value, 'agent'))?.id, set: (next) => write({ agent: next }) })

  const rows = computed<CostRow[]>(() => {
    if (!isNow.value) return month.value !== firstMonth ? [] : state.value.agents.filter(({ id }) => id in october.spent).map((agent): CostRow => ({ id: agent.id, agent, spent: october.spent[agent.id]!, budget: seeded.find((each) => each.id === agent.id)!.budget, pace: null, results: null, perResult: null, runs: [] })).sort((left, right) => right.spent - left.spent)
    if (day.value === null) return costs.value.agents.map(({ agent, spent, budget, pace, results, perResult }) => ({ id: agent.id, agent, spent, budget, pace, results, perResult, runs: [] }))
    const at = Number(day.value.slice(8)) - 1
    const [start, end] = [startOfDay(addDays(from.value, at)), startOfDay(addDays(from.value, at + 1))]
    return costs.value.agents.filter((each) => each.days[at]! > 0).map(({ agent, days }): CostRow => ({
      id: agent.id, agent, spent: days[at]!, budget: null, pace: null, results: null, perResult: null,
      runs: state.value.runs.filter((run) => run.agent === agent.id && run.startedAt >= start && run.startedAt < end).sort((left, right) => right.cost - left.cost),
    })).sort((left, right) => right.spent - left.spent)
  })
  return {
    month, current, isNow, day, open, costs, rows,
    before: computed(() => month.value < firstMonth), unused: computed(() => state.value.agents.length === 0),
    spent: computed(() => (isNow.value ? costs.value.spent : rows.value.reduce((sum, row) => sum + row.spent, 0))),
    budget: computed(() => (isNow.value ? costs.value.budget : october.of)),
    out: computed(() => standsOut(state.value, now.value.getTime(), late())),
  }
}
