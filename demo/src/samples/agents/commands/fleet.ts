// The day of the fleet: start something now, leave a planned run out, move it, change a rule, pause everything.
import type { Id, Moment, Recurrence, Run, Schedule, State } from '../model'
import { delay } from '../play/plan'
import { begin, planNext } from '../play/planned'
import { isWorking, restsSince, you } from '../rules/runs'
import { comes } from '../rules/fleet'
import { fromNowOn, isTaken, overlapOf, plannedOf, ruleOf, type Planned } from '../rules/schedule'
import { find, get, set } from '../rules/tables'
import { addDays } from '../rules/time'
import { clock, date } from '../rules/words'
import { done, log, refuse, type Command } from './command'

const when = (at: Moment): string => `${date(at)} ${clock(at)}`

/** The run that is at this task already, by the clock or because somebody has started it. */
const atWork = (state: State, id: Id): Run | undefined =>
  state.runs.find((run) => isWorking(run) && ((run.from === 'schedule' && ruleOf(state, run)?.id === id) || state.cues.some((cue) => cue.kind === 'stage' && cue.run === run.id && cue.given['schedule'] === id)))

/** Starts what a schedule would do, at once. */
export const runNow: Command<{ schedule: Id }> = (state, { schedule: id }, at) => {
  const schedule = get(state, 'schedules', id)
  const agent = get(state, 'agents', schedule.agent)
  if (state.fleet[0]!.paused !== null) return refuse('fleetPaused')
  if (agent.paused !== null) return refuse('paused', { name: agent.name })
  const going = atWork(state, id)
  if (going !== undefined) return refuse('atWork', { run: going.id })
  const { state: started, run } = begin(state, schedule, at, you(state))
  return done(log(started, at, `Started ${run} by hand`, { run, agent: agent.id }), 'started', { name: agent.name, run })
}

/** When a run the rule gives for `from` really begins. Once it has begun it is a run, and no plan any more. */
const beginsAt = ({ moved }: Schedule, from: Moment): Moment => moved.find((each) => each.from === from)?.to ?? from

export const skipOnce: Command<{ schedule: Id; at: Moment; skip?: boolean }> = (state, { schedule: id, at: planned, skip = true }, at) => {
  const schedule = get(state, 'schedules', id)
  const begins = beginsAt(schedule, planned)
  if (begins <= at) return refuse('started')
  // Another one may have been moved to where it stood.
  if (!skip && isTaken(schedule, planned, begins)) return refuse('occupied')
  const skipped = skip ? [...schedule.skipped.filter((each) => each !== planned), planned] : schedule.skipped.filter((each) => each !== planned)
  const { name } = get(state, 'agents', schedule.agent)
  return done(log(planNext(set(state, 'schedules', id, { skipped }), id, at), at, `${skip ? 'Leaves out' : 'Runs again'}: ${schedule.title}, ${when(planned)}`, { agent: schedule.agent }), skip ? 'skipped' : 'unskipped', { name })
}

/** One run at another time, or from now on every one: then the rule changes. */
export const moveRun: Command<{ schedule: Id; from: Moment; to: Moment; always?: boolean }> = (state, { schedule: id, from, to, always = false }, at) => {
  if (to <= at) return refuse('past', undefined, 'time')
  const schedule = get(state, 'schedules', id)
  if (beginsAt(schedule, from) <= at) return refuse('started')
  if (isTaken(schedule, from, to)) return refuse('occupied', undefined, 'time')
  const { name } = get(state, 'agents', schedule.agent)
  const changed = always ? fromNowOn(schedule, from, to) : undefined
  if (changed !== undefined) {
    return done(log(planNext(set(state, 'schedules', id, changed), id, at), at, `New rule for ${schedule.title}: ${clock(to)}`, { agent: schedule.agent }), 'ruleMoved', { name, time: clock(to) })
  }
  const moved = [...schedule.moved.filter((each) => each.from !== from), ...(to === from ? [] : [{ from, to }])]
  const next = log(planNext(set(state, 'schedules', id, { moved }), id, at), at, `Moved ${schedule.title} from ${when(from)} to ${when(to)}`, { agent: schedule.agent })
  const other = overlapOf(state, schedule, to)
  return other === undefined ? done(next, 'moved', { name, at: to }) : done(next, 'movedOverlap', { name, at: to, other: get(state, 'agents', other.agent).name })
}

export const updateSchedule: Command<{ schedule: Id; rule?: Recurrence; on?: boolean }> = (state, { schedule: id, rule, on }, at) => {
  const schedule = get(state, 'schedules', id)
  if (rule !== undefined && 'every' in rule && (rule.times.length === 0 || (rule.every !== 'day' && rule.days.length === 0))) return refuse('rule', undefined, 'rule')
  const next = set(state, 'schedules', id, { ...(rule === undefined ? {} : { rule, moved: [], skipped: [] }), ...(on === undefined ? {} : { on }) })
  const { name } = get(state, 'agents', schedule.agent)
  return done(log(planNext(next, id, at), at, on === undefined ? `Changed when it runs: ${schedule.title}` : `${on ? 'Turned on' : 'Turned off'}: ${schedule.title}`, { agent: schedule.agent }), on === undefined ? 'rule' : on ? 'ruleOn' : 'ruleOff', { name })
}

/** What a pause would do: how many runs stop, and which planned ones fall out if it lasts until this time tomorrow. */
export const effectOfPause = (state: State, at: Moment): { runs: number; planned: Planned[] } => ({
  runs: state.runs.filter(isWorking).length,
  planned: plannedOf(state, at, addDays(at, 1)).filter((each) => !each.skipped && comes(state, each)),
})
export const pauseFleet: Command<Record<never, never>> = (state, _, at) => {
  const [fleet] = state.fleet
  if (fleet!.paused !== null) return refuse('fleetPaused')
  return done(log(set(state, 'fleet', 'fleet', { paused: { by: you(state), at } }), at, 'Paused the fleet', {}), 'fleetPaused')
}
export const resumeFleet: Command<Record<never, never>> = (state, _, at) => {
  const { paused } = state.fleet[0]!
  if (paused === null) return refuse('running')
  // One that had stopped by itself rests on, or has gone on resting since: only until then the fleet held it.
  const held = (id: Id): number => (restsSince(find(state, 'runs', id)) ?? at) - paused.at
  const runs = state.runs.map((run) => (run.state === 'working' ? { ...run, rested: (run.rested ?? 0) + at - Math.max(run.since, paused.at) } : run))
  return done(log(delay({ ...set(state, 'fleet', 'fleet', { paused: null }), runs }, held), at, 'Resumed the fleet', {}), 'fleetResumed')
}
