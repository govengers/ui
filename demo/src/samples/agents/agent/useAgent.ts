// The agent that is open: how it works now, how it would work with its draft, and where that draft stands.
import { computed, type ComputedRef } from 'vue'
import type { Agent, Id, Setup, Test, TestSet } from '../model'
import { changesOf, type SetupChange } from '../rules/changes'
import { remarksOn, type Remark } from '../rules/remarks'
import { find } from '../rules/tables'
import { caseCount, compare, costOfTest, liveSetup, setupOf, verdictOf, workingOf, type Verdict } from '../rules/tests'
import { useStore } from '../store'

/** `untested`: never, `changed`: since its test. `free`: there are no cases to test with, so it may go live as it is. */
export type DraftStand = 'none' | 'untested' | 'changed' | 'running' | 'tested' | 'free'

export interface OpenAgent {
  agent: ComputedRef<Agent | undefined>
  /** As it would work: the live version with the draft in it. */
  setup: ComputedRef<Setup>
  live: ComputedRef<Setup>
  changes: ComputedRef<SetupChange[]>
  remarks: ComputedRef<Remark[]>
  set: ComputedRef<TestSet | undefined>
  stand: ComputedRef<DraftStand>
  /** The test of exactly this draft; the one before it when the draft has changed since. */
  test: ComputedRef<Test | undefined>
  verdict: ComputedRef<Verdict | undefined>
  /** What the next test would cost, in cents. */
  testPrice: ComputedRef<number>
}
const none: Setup = { instructions: '', tools: [], model: 'Large', perRun: null, sameStep: null, minutes: null }

export function useAgent(id: () => Id): OpenAgent {
  const { state } = useStore()
  const agent = computed(() => find(state.value, 'agents', id()))
  const setup = computed(() => (agent.value ? setupOf(agent.value) : none))
  const live = computed(() => (agent.value ? liveSetup(agent.value) : none))
  const set = computed(() => state.value.sets.find((each) => each.agent === id()))
  const test = computed(() => {
    const draft = agent.value?.draft
    if (!draft) return undefined
    return find(state.value, 'tests', draft.tested) ?? state.value.tests.filter((each) => each.agent === id() && each.version === draft.version).at(-1)
  })
  const stand = computed<DraftStand>(() => {
    const draft = agent.value?.draft
    if (!draft) return 'none'
    if (set.value === undefined) return 'free'
    if (draft.tested === null) return test.value === undefined ? 'untested' : 'changed'
    return test.value?.state === 'running' ? 'running' : test.value?.state === 'done' ? 'tested' : 'untested'
  })
  return {
    agent, setup, live, set, stand, test,
    changes: computed(() => (agent.value ? changesOf(agent.value) : [])),
    remarks: computed(() => remarksOn(setup.value)),
    verdict: computed(() => (test.value === undefined ? undefined : verdictOf(compare(state.value, test.value)))),
    testPrice: computed(() => (set.value === undefined ? 0 : costOfTest(workingOf(setup.value), caseCount(state.value, set.value.id)).cost)),
  }
}
