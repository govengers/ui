// The day of the fleet: start something now, leave a planned run out, move it, change a rule, pause everything.
import { weekdayOf, dayOf } from '../../../../../ui/dates'
import type { Id, Moment, Recurrence, State } from '../model'
import { delay } from '../play/advance'
import { scheduled } from '../play/cues'
import { plan as cue } from '../play/plan'
import { isWorking, you } from '../rules/runs'
import { datesOf, overlapOf } from '../rules/schedule'
import { drop, get, set } from '../rules/tables'
import { addDays, day } from '../rules/time'
import { clock } from '../rules/words'
import { done, log, refuse, type Command } from './command'

const when = (at: Moment): string => `${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${clock(at)}`

/** Starts what a schedule would do, at once. */
export const runNow: Command<{ schedule: Id }> = (state, { schedule: id }, at) => {
  const schedule = get(state, 'schedules', id)
  const agent = get(state, 'agents', schedule.agent)
  if (state.fleet[0]!.paused !== null) return refuse('fleetPaused')
  if (agent.paused !== null) return refuse('paused', { name: agent.name })
  const { state: started, run } = scheduled(state, schedule, at, you(state))
  return done(log(started, at, `Started ${run} by hand`, { run, agent: agent.id }), 'started', { name: agent.name, run })
}

export const skipOnce: Command<{ schedule: Id; at: Moment; skip?: boolean }> = (state, { schedule: id, at: date, skip = true }, at) => {
  const schedule = get(state, 'schedules', id)
  const skipped = skip ? [...schedule.skipped.filter((each) => each !== date), date] : schedule.skipped.filter((each) => each !== date)
  const { name } = get(state, 'agents', schedule.agent)
  return done(log(set(state, 'schedules', id, { skipped }), at, `${skip ? 'Leaves out' : 'Runs again'}: ${schedule.title}, ${when(date)}`, { agent: schedule.agent }), skip ? 'skipped' : 'unskipped', { name })
}

/** One run at another time, or from now on every one: then the rule changes. */
export const moveRun: Command<{ schedule: Id; from: Moment; to: Moment; always?: boolean }> = (state, { schedule: id, from, to, always = false }, at) => {
  if (to <= at) return refuse('past', undefined, 'time')
  const schedule = get(state, 'schedules', id)
  const { name } = get(state, 'agents', schedule.agent)
  if (always && 'every' in schedule.rule) {
    const { rule } = schedule
    const [old, new_] = [from, to].map((moment) => weekdayOf(dayOf(new Date(moment)))) as [number, number]
    const days = rule.every === 'week' ? [...new Set(rule.days.map((each) => (each === old ? new_ : each)))].sort() : rule.days
    const times = [...new Set(rule.times.map((time) => (time === clock(from) ? clock(to) : time)))].sort()
    return done(log(set(state, 'schedules', id, { rule: { ...rule, days, times }, moved: schedule.moved.filter((each) => each.from !== from) }), at, `New rule for ${schedule.title}: ${clock(to)}`, { agent: schedule.agent }), 'ruleMoved', { name, time: clock(to) })
  }
  const moved = [...schedule.moved.filter((each) => each.from !== from), ...(to === from ? [] : [{ from, to }])]
  // Whoever moves a run to in five minutes wants to see it begin.
  const free = drop(state, 'cues', (each) => each.kind === 'scheduled' && each.given['schedule'] === id && each.given['from'] === from)
  const waits = to - at < day ? cue(free, to, 'scheduled', null, { schedule: id, from }) : free
  const next = log(set(waits, 'schedules', id, { moved }), at, `Moved ${schedule.title} from ${when(from)} to ${when(to)}`, { agent: schedule.agent })
  const other = overlapOf(state, schedule, to)
  return other === undefined ? done(next, 'moved', { name, at: to }) : done(next, 'movedOverlap', { name, at: to, other: get(state, 'agents', other.agent).name })
}

export const updateSchedule: Command<{ schedule: Id; rule?: Recurrence; on?: boolean }> = (state, { schedule: id, rule, on }, at) => {
  const schedule = get(state, 'schedules', id)
  if (rule !== undefined && 'every' in rule && (rule.times.length === 0 || (rule.every !== 'day' && rule.days.length === 0))) return refuse('rule', undefined, 'rule')
  const next = set(state, 'schedules', id, { ...(rule === undefined ? {} : { rule, moved: [], skipped: [] }), ...(on === undefined ? {} : { on }) })
  const { name } = get(state, 'agents', schedule.agent)
  return done(log(next, at, on === undefined ? `Changed when it runs: ${schedule.title}` : `${on ? 'Turned on' : 'Turned off'}: ${schedule.title}`, { agent: schedule.agent }), on === undefined ? 'rule' : on ? 'ruleOn' : 'ruleOff', { name })
}

/** What a pause would do: how many runs stop, how many planned ones fall out until this time tomorrow. */
export const effectOfPause = (state: State, at: Moment): { runs: number; planned: number } => ({
  runs: state.runs.filter(isWorking).length,
  planned: state.schedules.filter((schedule) => schedule.on).reduce((sum, schedule) => sum + datesOf(schedule.rule, at, addDays(at, 1)).filter((date) => !schedule.skipped.includes(date)).length, 0),
})
export const pauseFleet: Command<Record<never, never>> = (state, _, at) => {
  const [fleet] = state.fleet
  if (fleet!.paused !== null) return refuse('fleetPaused')
  return done(log(set(state, 'fleet', 'fleet', { paused: { by: you(state), at } }), at, 'Paused the fleet', {}), 'fleetPaused')
}
export const resumeFleet: Command<Record<never, never>> = (state, _, at) => {
  const { paused } = state.fleet[0]!
  if (paused === null) return refuse('running')
  return done(log(delay(set(state, 'fleet', 'fleet', { paused: null }), at - paused.at), at, 'Resumed the fleet', {}), 'fleetResumed')
}
