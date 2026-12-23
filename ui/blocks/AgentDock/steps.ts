// The steps an agent message shows (D110): what the agent did or is doing on the server, or what
// "Do it" will do on screen.
import type { DrivePlan } from '../../agent/types'

export type StepStatus = 'waiting' | 'running' | 'done' | 'failed' | 'declined'

export interface AgentStep {
  id: string
  /** A sentence for the user ('Searched customers for "Initech"'), never a tool name or JSON. */
  label: string
  status: StepStatus
  /** What came of it, short: '3 found', or why it failed. */
  detail?: string | undefined
}

/** The step to name while the agent works: the newest that runs. */
export function runningStep(steps: readonly AgentStep[] | undefined): AgentStep | undefined {
  return steps?.filter(step => step.status === 'running').at(-1)
}

export function failedSteps(steps: readonly AgentStep[]): number {
  return steps.filter(step => step.status === 'failed').length
}

/** How far a driven plan is, by the index AgentCursor's `step` names. */
export interface PlanProgress {
  index: number
  state: 'running' | 'done' | 'stopped' | 'failed'
}

/**
 * A plan as steps: those with a `say`. One without a word belongs to the spoken step before it, so
 * that one runs, or fails, for it.
 */
export function planSteps(plan: DrivePlan, progress?: PlanProgress): AgentStep[] {
  const spoken = plan.steps.flatMap((step, index) => (step.say ? [{ index, label: step.say }] : []))
  const current = progress === undefined ? 0 : Math.max(0, spoken.filter(step => step.index <= progress.index).length - 1)
  return spoken.map((step, position) => ({ id: String(step.index), label: step.label, status: statusOf(position, current, progress?.state) }))
}

function statusOf(position: number, current: number, state: PlanProgress['state'] | undefined): StepStatus {
  if (state === undefined) return 'waiting'
  if (state === 'done' || position < current) return 'done'
  return position > current || state === 'stopped' ? 'waiting' : state
}
