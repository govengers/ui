// The lanes of the fleet as Lanes takes them: a run is one bar in the state it is in, a planned run is
// hollow until it begins.
import type { LaneBar, LaneRow, LaneState } from '../../../../../ui/blocks/Lanes/lanes'
import type { Moment, Run, RunState, State } from '../model'
import { comes, endOfPlanned, plannedId, type FleetLane } from '../rules/fleet'
import { isOver, nameOf } from '../rules/runs'
import { overlapOf, type Planned } from '../rules/schedule'
import { minute, startOfDay } from '../rules/time'
import { clock } from '../rules/words'
import { runMarks } from '../marks'

/** `waiting` is for a person here; a run that waits for a system is still at work, its sentence says for what. */
export const laneStates: Record<RunState, LaneState> = { working: 'running', waiting: 'running', yours: 'waiting', stuck: 'waiting', done: 'done', stopped: 'done', declined: 'done', failed: 'failed' }

export interface RowWords {
  number(value: number): string
  euro(cents: number): string
  when(at: Moment): string
  moved(time: string): string
  clash(other: string): string
  skipped: string
  /** On the bar of a run that cannot go on, in place of its title. */
  stuck: string
  /** Why nothing that is planned begins now; undefined while the fleet works. */
  rests: string | undefined
}
export interface Rest { start: Moment; end: Moment; label?: string }

const barOf = (run: Run, text: string | undefined): LaneBar => ({
  id: run.id, label: run.title, start: run.startedAt, end: isOver(run) ? run.since : undefined, state: laneStates[run.state], note: run.line, ...(run.state === 'stuck' ? { icon: runMarks.stuck.icon } : {}), ...(text === undefined ? {} : { text }),
  ...(run.state === 'working' && run.progress !== null ? { progress: run.progress.done / run.progress.of } : {}),
})
function plannedBar(planned: Planned, state: State, words: RowWords, text?: string): LaneBar {
  const other = planned.skipped || words.rests !== undefined ? undefined : overlapOf(state, planned.schedule, planned.at)
  return {
    id: plannedId(planned), label: planned.schedule.title, start: planned.at, end: endOfPlanned(planned), state: planned.skipped || words.rests !== undefined ? 'skipped' : 'planned', ...(text === undefined ? {} : { text }),
    ...(planned.skipped ? { note: words.skipped } : words.rests !== undefined ? { note: words.rests } : planned.at === planned.from ? {} : { note: words.moved(words.when(planned.from)) }),
    ...(other !== undefined && comes(state, other) ? { problem: words.clash(nameOf(state, other.agent)) } : {}),
  }
}

/** Shorter than this there is no room for a name on its bar: it says when it comes. */
const short = 45 * minute
/** In a week there is no room for names: a planned run says its time, one that is over only its colour. */
export function rowsOf(lanes: readonly FleetLane[], state: State, words: RowWords, week: boolean, rest: (lane: FleetLane) => Rest | undefined): LaneRow[] {
  return lanes.map((lane) => {
    const away = rest(lane)
    /** Several of one rule on one day are told apart by their time. */
    const often = ({ schedule, at }: Planned): boolean => lane.planned.filter((each) => each.schedule.id === schedule.id && startOfDay(each.at) === startOfDay(at)).length > 1
    return {
      id: lane.agent.id, label: lane.agent.name, icon: lane.agent.icon, values: { runs: words.number(lane.began), month: words.euro(lane.spent) },
      bars: [
        ...lane.runs.map((run) => barOf(run, week ? '' : run.state === 'stuck' ? words.stuck : undefined)),
        ...lane.planned.map((each) => plannedBar(each, state, words, week ? '' : often(each) || each.schedule.minutes * minute < short ? clock(each.at) : undefined)),
      ],
      ...(away === undefined ? {} : { away: [away] }),
    }
  })
}
