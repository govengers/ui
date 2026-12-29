// A stretch of time in the life of the fleet: which agent ran, runs, waits for a person and comes.
import type { Agent, Cents, Id, Moment, Request, Run, State } from '../model'
import { costsOf } from './costs'
import { byDue, isPending } from './desk'
import { isOver, isWorking } from './runs'
import { overlapOf, plannedOf, type Planned } from './schedule'
import { addDays, hour, minute, startOfDay } from './time'

export interface FleetLane {
  agent: Agent
  /** Every run that touches the stretch, in the order they began. */
  runs: Run[]
  /** What the schedules still bring in it, from now on; also what began the evening before and lasts into it. */
  planned: Planned[]
  /** How many of the runs began in it. */
  began: number
  /** Of the month, not of the stretch: what a budget is measured by. */
  spent: Cents
}

/** A run that waits for somebody has not ended: it stands there until it is answered. */
export const untilOf = (run: Run, now: Moment): Moment => (isOver(run) ? run.since : now)
/** What nobody has paused comes by itself. */
export const comes = (state: State, { agent }: Pick<Planned, 'agent'>): boolean => state.agents.find((each) => each.id === agent)?.paused === null
export const endOfPlanned = ({ at, schedule }: Planned): Moment => at + schedule.minutes * minute

export function lanesOf(state: State, from: Moment, to: Moment, now: Moment): FleetLane[] {
  const planned = plannedOf(state, Math.max(addDays(from, -1), now), to).filter((each) => comes(state, each) && endOfPlanned(each) > from)
  const spent = new Map(costsOf(state, now).agents.map((each) => [each.agent.id, each.spent]))
  return state.agents.map((agent) => {
    const runs = state.runs.filter((run) => run.agent === agent.id && run.startedAt < to && untilOf(run, now) > from).sort((left, right) => left.startedAt - right.startedAt)
    return { agent, runs, planned: planned.filter((each) => each.agent === agent.id), began: runs.filter((run) => run.startedAt >= from).length, spent: spent.get(agent.id) ?? 0 }
  })
}

/** Two planned runs on the booking system at one time, the next days first. */
export interface Clash { run: Planned; other: Planned }
export function clashesOf(state: State, now: Moment, days = 7): Clash[] {
  return plannedOf(state, now, addDays(now, days)).filter((each) => !each.skipped && comes(state, each)).flatMap((run) => {
    const other = overlapOf(state, run.schedule, run.at)
    // Told once, by the one that begins later.
    return other !== undefined && comes(state, other) && (other.at < run.at || (other.at === run.at && other.schedule.id < run.schedule.id)) ? [{ run, other }] : []
  })
}

export interface Glance {
  /** Runs that cannot go on, the most urgent first, each with the request that would let it. */
  stuck: { run: Run; request: Request | undefined }[]
  next: Planned | undefined
  /** Who watches over the coming night, and from or until when nobody does although it is night. */
  tonight: (Planned & { /** It is at work already. */ run?: Id; gap?: { from: Moment; to: Moment } }) | undefined
  clash: Clash | undefined
}
/** The watch that covers most of a night, with what it leaves open. */
function watchOf(runs: readonly (Planned & { run?: Id })[], night: { from: Moment; to: Moment }): Glance['tonight'] {
  const covers = (each: Planned): number => Math.min(endOfPlanned(each), night.to) - Math.max(each.at, night.from)
  const best = runs.filter((each) => each.schedule.watch === true && covers(each) > 0).sort((left, right) => covers(right) - covers(left))[0]
  if (best === undefined) return undefined
  if (best.at > night.from) return { ...best, gap: { from: night.from, to: best.at } }
  return endOfPlanned(best) < night.to ? { ...best, gap: { from: endOfPlanned(best), to: night.to } } : best
}
/** What one looks at the fleet for: is anything stuck, what comes, is tonight covered, do two get in each other's way. */
export function glanceOf(state: State, now: Moment): Glance {
  // Nothing comes by itself while the fleet rests.
  const ahead = state.fleet[0]!.paused === null ? plannedOf(state, now, addDays(now, 7)).filter((each) => !each.skipped && comes(state, each)) : []
  // Nobody is there from 20:00 to 06:00. After midnight it is still the same night.
  const from = startOfDay(now - 6 * hour) + 20 * hour
  const night = { from: Math.max(from, now), to: from + 10 * hour }
  const underWay = state.fleet[0]!.paused === null ? plannedOf(state, addDays(now, -1), now + 1).flatMap((each) => {
    const run = state.runs.find((one) => one.agent === each.agent && one.startedAt === each.at && isWorking(one))
    return run === undefined ? [] : [{ ...each, run: run.id }]
  }) : []
  return {
    stuck: state.runs.filter((run) => run.state === 'stuck').map((run) => ({ run, request: state.requests.filter((request) => request.run === run.id && isPending(request)).sort(byDue)[0] })),
    next: ahead[0], tonight: watchOf([...underWay, ...ahead], night), clash: clashesOf(state, now)[0],
  }
}

/** The run a planned bar stands for, in an address: `S-4@2026-11-19T15:10`, by what the rule says. */
export const plannedId = ({ schedule, from }: Pick<Planned, 'schedule' | 'from'>): string => {
  const date = new Date(from)
  const two = (value: number): string => String(value).padStart(2, '0')
  return `${schedule.id}@${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`
}
export function plannedAt(state: State, id: string): Planned | undefined {
  const [schedule = '', text = ''] = id.split('@')
  const row = state.schedules.find((each) => each.id === schedule)
  const from = new Date(text).getTime()
  if (row === undefined || Number.isNaN(from)) return undefined
  const at = row.moved.find((each) => each.from === from)?.to ?? from
  return plannedOf(state, at, at + minute).find((each) => each.schedule.id === schedule && each.from === from)
}
