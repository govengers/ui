// When something runs next: the dates a rule gives, with single ones left out or moved.
import { dayOf } from '../../../../../ui/dates'
import { nextDates, type Occurrence } from '../../../../../ui/blocks/RecurrenceField/recurrence'
import type { Id, Moment, Recurrence, Run, Schedule, State } from '../model'
import { addDays } from './time'
import { clock } from './words'

const occurrence = (at: Moment): Required<Occurrence> => ({ day: dayOf(new Date(at)), time: clock(at) })
const momentOf = ({ day, time = '00:00' }: Occurrence): Moment => new Date(`${day}T${time}`).getTime()

/** Every moment the rule gives in [from, to), without what was changed by hand. */
export function datesOf(rule: Recurrence, from: Moment, to: Moment): Moment[] {
  if ('event' in rule) return []
  // What is asked for by number is asked for again until it reaches the end.
  for (let count = 16; ; count *= 4) {
    const dates = nextDates(rule, occurrence(from - 1), count).map(momentOf)
    if (dates.length < count || dates.at(-1)! >= to) return dates.filter((at) => at >= from && at < to)
  }
}

export interface Planned { schedule: Schedule; agent: Id; at: Moment; /** What the rule says, when somebody moved it. */ from: Moment; skipped: boolean }
/** What one schedule brings in [from, to), in its order. */
export function datesIn(schedule: Schedule, from: Moment, to: Moment): Planned[] {
  if (!schedule.on) return []
  const moved = new Map(schedule.moved.map((each) => [each.from, each.to]))
  // A run that was moved into the span may belong outside of it, and the other way round.
  const given = new Set([...datesOf(schedule.rule, from, to), ...moved.keys()])
  return [...given].map((rule) => ({ schedule, agent: schedule.agent, at: moved.get(rule) ?? rule, from: rule, skipped: schedule.skipped.includes(rule) }))
    .filter((each) => each.at >= from && each.at < to).sort((left, right) => left.at - right.at)
}
/** The runs that are planned in [from, to), in their order; skipped ones are in it and say so. */
export const plannedOf = (state: State, from: Moment, to: Moment): Planned[] => state.schedules.flatMap((schedule) => datesIn(schedule, from, to)).sort((left, right) => left.at - right.at)
/** The next run of a schedule that nobody has left out. A month ahead is not enough where a run by the month was left out: then a year is. */
export function nextRun(schedule: Schedule, after: Moment): Planned | undefined {
  for (const days of [38, 400]) {
    const next = datesIn(schedule, after + 1, addDays(after, days)).find(({ skipped }) => !skipped)
    if (next !== undefined) return next
  }
  return undefined
}
/** Whether a schedule runs at this time anyway: another of its runs moved there would be lost in it. */
export const isTaken = (schedule: Schedule, from: Moment, to: Moment): boolean => datesIn(schedule, to, to + 1).some((each) => each.from !== from && !each.skipped)
export function nextOf({ rule }: Pick<Schedule, 'rule'>, now: Moment, count = 3): Moment[] {
  return 'event' in rule ? [] : nextDates(rule, occurrence(now), count).map(momentOf)
}
/** The rule that began a run; undefined for one a person started, and for one that something without a rule set off. */
export function ruleOf(state: State, { agent, from }: Pick<Run, 'agent' | 'from'>): Schedule | undefined {
  return from === 'person' ? undefined : state.schedules.find((schedule) => schedule.agent === agent && 'event' in schedule.rule === (from === 'event'))
}
/** Another planned run on the booking system at the same time; both would slow the counter down. */
export function overlapOf(state: State, schedule: Schedule, at: Moment): Planned | undefined {
  if (!schedule.bookings) return undefined
  const end = at + schedule.minutes * 60_000
  return plannedOf(state, at - 12 * 3_600_000, end).find((other) => other.schedule.id !== schedule.id && other.schedule.bookings && !other.skipped && other.at < end && other.at + other.schedule.minutes * 60_000 > at)
}
