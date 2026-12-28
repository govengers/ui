// The day of the fleet: start something now, leave a planned run out, move it, change a rule, pause everything.
import type { Id, Moment, PlanStep, Recurrence, State } from '../model'
import { delay } from '../play/advance'
import { plan as cue } from '../play/cues'
import { isWorking, nextStep, you } from '../rules/runs'
import { datesOf, overlapOf } from '../rules/schedule'
import { add, get, nextId, set } from '../rules/tables'
import { addDays, second } from '../rules/time'
import { clock } from '../rules/words'
import { done, log, refuse, type Command } from './command'

const when = (at: Moment): string => `${new Date(at).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${clock(at)}`

/** Starts what a schedule would do, at once. */
export const runNow: Command<{ schedule: Id }> = (state, { schedule: id }, at) => {
  const schedule = get(state, 'schedules', id)
  const agent = get(state, 'agents', schedule.agent)
  if (state.fleet[0]!.paused !== null) return refuse('fleetPaused')
  if (agent.paused !== null) return refuse('paused', { name: agent.name })
  const run = nextId(state, 'runs', 'R-')
  const plan = ['Read what there is', 'Work through it', 'Write down the result'].map((text, index): PlanStep => ({ id: `${run}/${index + 1}`, text, state: index === 0 ? 'doing' : 'open' }))
  const added = add(state, 'runs', { id: run, agent: agent.id, version: agent.live, title: schedule.title, state: 'working', line: 'Reading what there is', progress: null, from: 'person', by: you(state), startedAt: at, since: at, before: [], cost: 0, results: 0, plan, files: [], told: null, continues: null })
  const started = cue(nextStep(added, run, { at, seconds: null, cents: 1, doing: 'Reading what there is' }), at + 8 * second, 'work', run, { line: 'Done, started by hand' })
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
    const days = rule.every === 'week' ? rule.days.map((day) => (day === (new Date(from).getDay() || 7) ? new Date(to).getDay() || 7 : day)).sort() : rule.days
    const times = rule.times.map((time) => (time === clock(from) ? clock(to) : time)).sort()
    return done(log(set(state, 'schedules', id, { rule: { ...rule, days, times }, moved: schedule.moved.filter((each) => each.from !== from) }), at, `New rule for ${schedule.title}: ${clock(to)}`, { agent: schedule.agent }), 'ruleMoved', { name, time: clock(to) })
  }
  const moved = [...schedule.moved.filter((each) => each.from !== from), ...(to === from ? [] : [{ from, to }])]
  const next = log(set(state, 'schedules', id, { moved }), at, `Moved ${schedule.title} from ${when(from)} to ${when(to)}`, { agent: schedule.agent })
  const other = overlapOf(state, schedule, to)
  return other === undefined ? done(next, 'moved', { name, time: clock(to) }) : done(next, 'movedOverlap', { name, time: clock(to), other: get(state, 'agents', other.agent).name })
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
