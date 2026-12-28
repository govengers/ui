// When something runs next: the dates a rule gives, with single ones left out or moved.
import type { Id, Moment, Recurrence, Schedule, State } from '../model'
import { addDays, startOfDay } from './time'

function onDay(rule: Exclude<Recurrence, { event: string }>, day: Moment): boolean {
  const date = new Date(day)
  if (rule.every === 'day') return true
  return rule.days.includes(rule.every === 'week' ? date.getDay() || 7 : date.getDate())
}
/** Every moment the rule gives in [from, to), without what was changed by hand. */
export function datesOf(rule: Recurrence, from: Moment, to: Moment): Moment[] {
  if ('event' in rule) return []
  const dates: Moment[] = []
  for (let day = startOfDay(from); day < to; day = addDays(day, 1)) {
    if (!onDay(rule, day)) continue
    for (const time of [...rule.times].sort()) {
      const [hours = 0, minutes = 0] = time.split(':').map(Number)
      const at = new Date(day).setHours(hours, minutes, 0, 0)
      if (at >= from && at < to) dates.push(at)
    }
  }
  return dates
}

export interface Planned { schedule: Schedule; agent: Id; at: Moment; /** What the rule says, when somebody moved it. */ from: Moment; skipped: boolean }
/** The runs that are planned in [from, to), in their order; skipped ones are in it and say so. */
export function plannedOf(state: State, from: Moment, to: Moment): Planned[] {
  return state.schedules.filter((schedule) => schedule.on).flatMap((schedule) => {
    const moved = new Map(schedule.moved.map((each) => [each.from, each.to]))
    // A run that was moved into the span may belong outside of it, and the other way round.
    const given = new Set([...datesOf(schedule.rule, from, to), ...moved.keys()])
    return [...given].map((rule) => ({ schedule, agent: schedule.agent, at: moved.get(rule) ?? rule, from: rule, skipped: schedule.skipped.includes(rule) }))
  }).filter((each) => each.at >= from && each.at < to).sort((left, right) => left.at - right.at)
}
export function nextOf(schedule: Schedule, now: Moment, count = 3): Moment[] {
  return datesOf(schedule.rule, now, addDays(now, 'every' in schedule.rule && schedule.rule.every === 'month' ? 31 * (count + 1) : 7 * (count + 1))).slice(0, count)
}
/** Another planned run on the booking system at the same time; both would slow the counter down. */
export function overlapOf(state: State, schedule: Schedule, at: Moment): Planned | undefined {
  if (!schedule.bookings) return undefined
  const end = at + schedule.minutes * 60_000
  return plannedOf(state, at - 12 * 3_600_000, end).find((other) => other.schedule.id !== schedule.id && other.schedule.bookings && !other.skipped && other.at < end && other.at + other.schedule.minutes * 60_000 > at)
}
