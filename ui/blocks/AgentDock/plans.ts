// The plan of an answer that the person started (D25): Show me leads them through it (Tour), Do it hands
// it to the AgentCursor. One at a time; where it stands and how it ended stays known, so its answer can
// say so and offer to go on.
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import type { DrivePlan } from '../../agent/types'
import type { PlanRun } from './steps'

/** `tell`: whether one runs, and how it ended. */
export function usePlans(tell: (running: boolean, ended?: Exclude<PlanRun['state'], 'running'>) => void) {
  const run = shallowRef<PlanRun>()
  const showing = shallowRef<DrivePlan | null>(null)
  const driving = shallowRef<DrivePlan | null>(null)
  const cursor = useTemplateRef<{ stop(): void; resume(): void }>('cursor')

  function start(id: string, plan: DrivePlan, way: PlanRun['way']): void {
    if (run.value?.id === id && run.value.way === way && run.value.state === 'running') return // it runs already; a push may have built the plan anew
    // A new object, for a plan that is run a second time.
    showing.value = way === 'show' ? { ...plan } : null
    driving.value = way === 'do' ? { ...plan } : null
    run.value = { id, plan, way, index: 0, state: 'running' }
  }
  function step(index: number): void {
    if (run.value) run.value = { ...run.value, index, state: 'running', asks: false, why: undefined }
  }
  /** The cursor stands at the button and waits for a yes, or has it. */
  function asks(waiting: boolean): void {
    if (run.value) run.value = { ...run.value, asks: waiting }
  }
  function ended(state: Exclude<PlanRun['state'], 'running'>, why?: string): void {
    showing.value = null // the cursor keeps its plan: it can go on with it
    if (run.value) run.value = { ...run.value, state, asks: false, why }
  }
  function takeOver(): void {
    if (run.value?.way === 'do') cursor.value?.stop()
    else ended('stopped')
  }
  function resume(): void {
    cursor.value?.resume()
  }
  /** Its answer is gone with its conversation: nothing goes on that nobody can see or stop. */
  function drop(): void {
    takeOver()
    showing.value = driving.value = null
    run.value = undefined
  }

  const running = computed(() => run.value?.state === 'running')
  watch(running, (now) => {
    const state = run.value?.state
    if (now) tell(true)
    else tell(false, state === undefined || state === 'running' ? 'stopped' : state)
  })
  // Closing the dock ends its plan: without this the shell would keep the next dock collapsed.
  onBeforeUnmount(() => {
    if (running.value) tell(false, 'stopped')
  })

  return { run, running, showing, driving, start, step, asks, ended, takeOver, resume, drop }
}
