// One set of cases with its last test, or an earlier one, held against the version that was live. What is shown and
// which case is open stands in the address.
import { computed, type ComputedRef, type WritableComputedRef } from 'vue'
import { textIn, useAddress } from '../../../../../ui/address'
import { useAgent, type OpenAgent } from '../agent/useAgent'
import type { Case, Cents, Id, Test, TestSet } from '../model'
import { find } from '../rules/tables'
import { compare, liveOn, overpaidIn, suggestionFor, testsOn, verdictOf, wasDraft, type Change, type Compared, type Verdict } from '../rules/tests'
import { verdictKey, type VerdictKey } from '../rules/verdict'
import { useStore } from '../store'

export interface OpenTest {
  set: ComputedRef<TestSet | undefined>
  agent: OpenAgent
  test: ComputedRef<Test | undefined>
  /** It was chosen by its address and is not the last one any more. */
  earlier: ComputedRef<boolean>
  /** Whether it says something about the agent as it would work now, or about a draft that has changed since. */
  current: ComputedRef<boolean>
  compared: ComputedRef<Compared[]>
  verdict: ComputedRef<Verdict>
  says: ComputedRef<VerdictKey>
  /** The live version by itself: against nothing there is no better and no worse, only right and wrong. */
  alone: ComputedRef<boolean>
  /** The sentence that would repair what is newly wrong, and which cases; null when there is none, or when the test is no longer about the draft. */
  suggestion: ComputedRef<{ line: string; cases: Compared[] } | null>
  /** What goes out too much without a yes. */
  overpaid: ComputedRef<{ cases: Case[]; cents: Cents }>
  /** What somebody has begun to correct, by case: the next case and back loses none of it. */
  begun: Map<Id, Correction>
  /** The tested draft has gone live, on exactly this test. */
  published: ComputedRef<boolean>
  /** What is looked at: one outcome, or null for everything that needs a look. */
  outcome: WritableComputedRef<Change | null>
  listed: ComputedRef<{ change: Change; cases: Compared[] }[]>
  open: WritableComputedRef<string | null>
  opened: ComputedRef<Compared | undefined>
  /** The case before or after the open one, in the order of the list; without one the first. `among`: only those with this outcome. */
  step: (by: 1 | -1, among?: Change) => void
  /** Back to all of the last test. */
  toLast: () => void
}
export interface Correction { what: 'right' | 'out'; right: number | null; reason: string }
/** In the address: how the live version did before anything was tested here. */
export const known = 'known'
const looks: readonly Change[] = ['worse', 'wrong', 'missed', 'open', 'better', 'same']

export function useTest(id: () => Id): OpenTest {
  const { state } = useStore()
  const { query, write } = useAddress()
  const set = computed(() => find(state.value, 'sets', id()))
  const agent = useAgent(() => set.value?.agent ?? '')
  const last = computed(() => testsOn(state.value, id()).at(-1))
  const test = computed(() => { const asked = textIn(query.value, 'test'); return asked === known ? undefined : state.value.tests.find((each) => each.set === id() && each.id === asked) ?? last.value })
  const compared = computed(() => (set.value === undefined ? [] : test.value ? compare(state.value, test.value) : liveOn(state.value, set.value)))
  const verdict = computed(() => verdictOf(compared.value))
  const current = computed(() => {
    const { value: now } = agent.agent
    if (now === undefined) return false
    if (now.draft !== null) return test.value !== undefined && test.value.id === now.draft.tested
    return test.value === undefined || (test.value.version === now.live && !wasDraft(state.value, test.value))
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
  const published = computed(() => test.value !== undefined && test.value.version !== test.value.against.version && agent.agent.value?.live === test.value.version && !wasDraft(state.value, test.value))
  return {
    set, agent, test, earlier: computed(() => test.value !== last.value), toLast: () => write({ outcome: undefined, test: undefined }), current, compared, verdict, outcome, listed, open, step, begun: new Map(),
    overpaid: computed(() => overpaidIn(compared.value)),
    says: computed(() => verdictKey(test.value, verdict.value)),
    alone: computed(() => test.value === undefined || test.value.version === test.value.against.version),
    published,
    suggestion: computed(() => (test.value === undefined || !current.value || published.value ? null : suggestionFor(test.value, compared.value))),
    opened: computed(() => compared.value.find((each) => each.case.id === open.value)),
  }
}
