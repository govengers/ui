// The plan as the rows of Lanes: a project with its phases and gates under it, and what each of them is
// today. What may move and what follows from it is rules/push.ts; nothing is decided here.
import type { LaneItem, LaneRow, LaneState } from '../../../../../ui/blocks/Lanes/lanes'
import type { Day } from '../days'
import type { Phase } from '../model'
import { asStep, stateOf } from '../rules/push'
import type { PlannedGate, PlanRead } from '../server/reads'

/** The words a bar takes along; each comes from the page, in the reader's language. */
export interface LaneWords {
  /** Why it is fixed: "Booked with the lab. ..." */
  booked: (phase: Phase) => string
  /** Wrong in itself: it should be over by now. */
  late: (phase: Phase) => string | undefined
  /** A colleague asks for other dates. */
  asked: (phase: Phase) => string | undefined
}

/** Rows and bars have ids of their own; a row under a project is named after what stands in it. */
export const rowOf = (id: string): string => `row:${id}`
export const thingIn = (row: string): string | undefined => (row.startsWith('row:') ? row.slice(4) : undefined)

const drawnAs: Record<ReturnType<typeof stateOf>, LaneState | undefined> = { done: 'done', running: 'running', booked: undefined, planned: 'planned' }

function phaseBar(phase: Phase, today: Day, words: LaneWords): LaneItem {
  return {
    id: phase.id, label: phase.name, start: phase.start, end: phase.end, after: phase.after, state: drawnAs[stateOf(phase, today)],
    fixed: phase.fixed && !phase.done ? words.booked(phase) : undefined, problem: words.late(phase), note: words.asked(phase),
  }
}
function gateMark(gate: PlannedGate): LaneItem {
  const { after, done } = asStep(gate)
  return { id: gate.id, label: gate.name, at: gate.date, after, state: done ? 'done' : 'planned' }
}

export const rowsOf = (plan: PlanRead, today: Day, words: LaneWords): LaneRow[] => plan.projects.flatMap((project): LaneRow[] => [
  { id: project.id, label: project.name, bars: [] },
  ...[...project.phases.map((phase) => phaseBar(phase, today, words)), ...project.gates.map(gateMark)].map((item) => ({ id: rowOf(item.id), label: item.label, parent: project.id, bars: [item] })),
])
