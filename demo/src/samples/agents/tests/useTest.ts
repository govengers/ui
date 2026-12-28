// One set of cases with its last test, held against the version that was live. What is shown and which case is
// open stands in the address.
import { computed, type ComputedRef, type WritableComputedRef } from 'vue'
import { textIn, useAddress } from '../../../../../ui/address'
import { useAgent, type OpenAgent } from '../agent/useAgent'
import type { Id, Test, TestSet } from '../model'
import { find } from '../rules/tables'
import { compare, liveOn, suggestionFor, verdictOf, type Change, type Compared, type Verdict } from '../rules/tests'
import { verdictKey, type VerdictKey } from '../rules/verdict'
import { useStore } from '../store'

export interface OpenTest {
  set: ComputedRef<TestSet | undefined>
  agent: OpenAgent
  test: ComputedRef<Test | undefined>
  /** Whether it says something about the agent as it would work now, or about a draft that has changed since. */
  current: ComputedRef<boolean>
  compared: ComputedRef<Compared[]>
  verdict: ComputedRef<Verdict>
  says: ComputedRef<VerdictKey>
  /** The live version by itself: against nothing there is no better and no worse, only right and wrong. */
  alone: ComputedRef<boolean>
  /** The sentence that would repair what is newly wrong; null when there is none, or when the test is no longer about the draft. */
  suggestion: ComputedRef<string | null>
  /** The tested draft has gone live. */
  published: ComputedRef<boolean>
  /** What is looked at: one outcome, or null for everything that needs a look. */
  outcome: WritableComputedRef<Change | null>
  listed: ComputedRef<{ change: Change; cases: Compared[] }[]>
  open: WritableComputedRef<string | null>
  opened: ComputedRef<Compared | undefined>
  /** The case before or after the open one, in the order of the list; without one the first. `among`: only those with this outcome. */
  step: (by: 1 | -1, among?: Change) => void
}
const looks: readonly Change[] = ['worse', 'wrong', 'missed', 'open', 'better', 'same']

export function useTest(id: () => Id): OpenTest {
  const { state } = useStore()
  const { query, write } = useAddress()
  const set = computed(() => find(state.value, 'sets', id()))
  const agent = useAgent(() => set.value?.agent ?? '')
  const test = computed(() => state.value.tests.filter((each) => each.set === id()).at(-1))
  const compared = computed(() => (set.value === undefined ? [] : test.value ? compare(state.value, test.value) : liveOn(state.value, set.value)))
  const verdict = computed(() => verdictOf(compared.value))
  const current = computed(() => {
    const { value: now } = agent.agent
    if (now === undefined) return false
    if (now.draft !== null) return test.value !== undefined && test.value.id === now.draft.tested
    return test.value === undefined || test.value.version === now.live
  })
  const outcome = computed<Change | null>({
    // What is not known yet is all there in the end: then everything shows again.
    get: () => looks.find((each) => each === textIn(query.value, 'outcome') && (each !== 'open' || compared.value.some(({ change }) => change === 'open'))) ?? null,
    set: (next) => write({ outcome: next ?? undefined }),
  })
  const listed = computed(() => (outcome.value ? [outcome.value] : looks.filter((each) => each !== 'same')).map((change) => ({ change, cases: compared.value.filter((each) => each.change === change && (change !== 'open' || each.fresh)) })).filter(({ cases }) => cases.length > 0))
  const open = computed<string | null>({
    get: () => { const n = Number(textIn(query.value, 'case')); return compared.value.find((each) => each.case.n === n)?.case.id ?? null },
    set: (next) => write({ case: next === null ? undefined : String(compared.value.find((each) => each.case.id === next)?.case.n) }),
  })
  function step(by: 1 | -1, among?: Change): void {
    const order = among === undefined ? listed.value.flatMap(({ cases }) => cases.map((each) => each.case.id)) : compared.value.filter((each) => each.change === among).map((each) => each.case.id)
    // A case that is not in the list, opened from the grid: on in the order of the numbers.
    const all = among === undefined && open.value !== null && !order.includes(open.value) ? compared.value.map((each) => each.case.id) : order
    const at = open.value === null ? -1 : all.indexOf(open.value)
    const next = all[at < 0 ? 0 : (at + by + all.length) % all.length]
    if (next !== undefined) open.value = next
  }
  const published = computed(() => test.value !== undefined && test.value.version !== test.value.against.version && agent.agent.value?.live === test.value.version)
  return {
    set, agent, test, current, compared, verdict, outcome, listed, open, step,
    says: computed(() => verdictKey(test.value, verdict.value)),
    alone: computed(() => test.value === undefined || test.value.version === test.value.against.version),
    published,
    suggestion: computed(() => (test.value === undefined || !current.value || published.value ? null : suggestionFor(test.value, verdict.value))),
    opened: computed(() => compared.value.find((each) => each.case.id === open.value)),
  }
}
