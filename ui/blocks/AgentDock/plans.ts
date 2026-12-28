// The plan of an answer that the person started (D25): Show me leads them through it (Tour), Do it hands
// it to the AgentCursor. One at a time; where it stands and how it ended stays known, so its answer can
// say so and offer to go on.
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { needsPause } from '../../AgentCursor/cursor'
import { findAction } from '../../agent/registry'
import type { DrivePlan, DriveStep } from '../../agent/types'
import type { PlanRun } from './steps'

/** Whether the cursor will stop at a step for the person, by the rule it goes by itself. */
function asksAt(step: DriveStep | undefined, unattended: readonly string[] | undefined): boolean {
  if (step?.kind !== 'click') return step?.kind === 'pause'
  return needsPause({ action: 'action' in step.target ? step.target.action : undefined, submits: false, own: false }, findAction, unattended)
}

/** `unattended`: the actions it may press without asking. */
export function usePlans(tell: (running: boolean) => void, unattended: () => readonly string[] | undefined) {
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
    if (run.value) run.value = { ...run.value, index, state: 'running', asks: run.value.way === 'do' && asksAt(run.value.plan.steps[index], unattended()), why: undefined }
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

  const running = computed(() => run.value?.state === 'running')
  watch(running, tell)
  // Closing the dock ends its plan: without this the shell would keep the next dock collapsed.
  onBeforeUnmount(() => {
    if (running.value) tell(false)
  })

  return { run, running, showing, driving, start, step, ended, takeOver, resume }
}
