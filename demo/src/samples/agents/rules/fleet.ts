// A stretch of time in the life of the fleet: which agent ran, runs, waits for a person and comes.
import type { Agent, Cents, Id, Moment, Request, Run, State } from '../model'
import { costsOf } from './costs'
import { byDue, isPending } from './desk'
import { isOver, isWorking } from './runs'
import { overlapOf, plannedOf, ruleOf, type Planned } from './schedule'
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

/** `late`: the provider has not reported today yet, so what was spent ends with yesterday, as on every other page. */
export function lanesOf(state: State, from: Moment, to: Moment, now: Moment, late = false): FleetLane[] {
  const planned = plannedOf(state, Math.max(addDays(from, -1), now), to).filter((each) => comes(state, each) && endOfPlanned(each) > from)
  const spent = new Map(costsOf(state, now, late).agents.map((each) => [each.agent.id, each.spent]))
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
  /** Who watches over the coming night, from when to when somebody does, and the longest time in it when nobody does. */
  tonight: Watch | undefined
  /** Two at one time on the booking system, the next ones first. */
  clashes: Clash[]
}
interface Span { from: Moment; to: Moment }
type Watching = Planned & { /** It is at work already. */ run?: Id }
type Watch = Watching & { /** From the first watch of the night to the last. */ watched: Span; gap?: Span }
/** The watch that covers most of a night, and what all of them together leave open. */
function watchOf(runs: readonly Watching[], night: Span): Watch | undefined {
  const covers = (each: Planned): number => Math.min(endOfPlanned(each), night.to) - Math.max(each.at, night.from)
  const watches = runs.filter((each) => each.schedule.watch === true && covers(each) > 0).sort((left, right) => left.at - right.at)
  if (watches.length === 0) return undefined
  const gaps: Span[] = []
  let to = night.from
  for (const each of watches) {
    if (each.at > to) gaps.push({ from: to, to: each.at })
    to = Math.max(to, endOfPlanned(each))
  }
  if (to < night.to) gaps.push({ from: to, to: night.to })
  const best = [...watches].sort((left, right) => covers(right) - covers(left))[0]!
  const gap = gaps.sort((left, right) => right.to - right.from - (left.to - left.from))[0]
  return { ...best, watched: { from: watches[0]!.at, to }, ...(gap === undefined ? {} : { gap }) }
}
/** What one looks at the fleet for: is anything stuck, what comes, is tonight covered, do two get in each other's way. */
export function glanceOf(state: State, now: Moment): Glance {
  // Nothing comes by itself while the fleet rests.
  const ahead = state.fleet[0]!.paused === null ? plannedOf(state, now, addDays(now, 7)).filter((each) => !each.skipped && comes(state, each)) : []
  // Nobody is there from 20:00 to 06:00. After midnight it is still the same night.
  const from = startOfDay(now - 6 * hour) + 20 * hour
  const night = { from: Math.max(from, now), to: from + 10 * hour }
  // What is at work stays at work, also when its rule has been changed or turned off since.
  const underWay = state.fleet[0]!.paused === null ? state.runs.filter(isWorking).flatMap((run) => {
    const schedule = ruleOf(state, run)
    return schedule?.watch === true ? [{ schedule, agent: run.agent, at: run.startedAt, from: run.startedAt, skipped: false, run: run.id }] : []
  }) : []
  return {
    stuck: state.runs.filter((run) => run.state === 'stuck').map((run) => ({ run, request: state.requests.filter((request) => request.run === run.id && isPending(request)).sort(byDue)[0] })),
    next: ahead[0], tonight: watchOf([...underWay, ...ahead], night), clashes: clashesOf(state, now),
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
