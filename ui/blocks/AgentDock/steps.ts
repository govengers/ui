// The steps an agent message shows (D110): what the agent did or is doing on the server, or what
// "Do it" will do on screen.
import type { DrivePlan } from '../../agent/types'

export type StepStatus = 'waiting' | 'running' | 'done' | 'failed' | 'declined'

export interface AgentStep {
  id: string
  /** A sentence for the user ('Searched customers for "Bar Centrale"'), never a tool name or JSON. */
  label: string
  /** The same while it runs ('Searching customers for "Bar Centrale"'). */
  doing?: string | undefined
  status: StepStatus
  /** What came of it, short: '3 found', or why it failed. */
  detail?: string | undefined
}

/** What a step says now. */
export function sentenceOf(step: AgentStep): string {
  return step.status === 'running' ? step.doing ?? step.label : step.label
}

/** The step to name while the agent works: the newest that runs. */
export function runningStep(steps: readonly AgentStep[] | undefined): AgentStep | undefined {
  return steps?.filter(step => step.status === 'running').at(-1)
}

export function failedSteps(steps: readonly AgentStep[]): number {
  return steps.filter(step => step.status === 'failed').length
}

/** A plan that was started, by the index AgentCursor's and Tour's `step` name. */
export interface PlanRun {
  /** The message it came from. */
  id: string
  plan: DrivePlan
  way: 'show' | 'do'
  index: number
  state: 'running' | 'done' | 'stopped' | 'failed'
  /** The step it stands at is the person's: nothing goes on until they said yes or did it. */
  asks?: boolean | undefined
  /** Why a step did not go through, as a sentence. */
  why?: string | undefined
}


/** Where a started plan is, counted in steps with a `say`. One without a word belongs to the spoken step before it. */
export function placeOf(plan: DrivePlan, index: number): { n: number; total: number } {
  const spoken = plan.steps.flatMap((step, position) => (step.say ? [position] : []))
  return { n: Math.max(1, spoken.filter(position => position <= index).length), total: Math.max(1, spoken.length) }
}

/** A plan as steps: those with a `say`, as far as "Do it" got with them. */
export function planSteps(plan: DrivePlan, run?: Pick<PlanRun, 'index' | 'state'>): AgentStep[] {
  const current = run === undefined ? 0 : placeOf(plan, run.index).n - 1
  return plan.steps.flatMap((step, index) => (step.say ? [{ id: String(index), label: step.say }] : []))
    .map((step, position) => ({ ...step, status: statusOf(position, current, run?.state) }))
}

function statusOf(position: number, current: number, state: PlanRun['state'] | undefined): StepStatus {
  if (state === undefined) return 'waiting'
  if (state === 'done' || position < current) return 'done'
  return position > current || state === 'stopped' ? 'waiting' : state
}
