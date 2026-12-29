// When something runs next: the dates a rule gives, with single ones left out or moved.
import { dayOf, endOf, plus, weekdayOf, type Day } from '../../../../../ui/dates'
import { nextDates, type Occurrence, type RuleDay } from '../../../../../ui/blocks/RecurrenceField/recurrence'
import type { Id, Moment, Recurrence, Run, Schedule, State } from '../model'
import { clock } from './words'

const occurrence = (at: Moment): { day: Day; time: string } => ({ day: dayOf(new Date(at)), time: clock(at) })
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
/** The next run of a schedule that nobody has left out, in however many years. */
export function nextRun(schedule: Schedule, after: Moment): Planned | undefined {
  const { rule, on, agent } = schedule
  if (!on) return undefined
  const moved = schedule.moved.filter(({ from, to }) => to > after && !schedule.skipped.includes(from)).map(({ from, to }) => ({ from, at: to }))
  const changed = new Set([...schedule.skipped, ...schedule.moved.map(({ from }) => from)])
  // One more than were changed by hand: one of them is as the rule says.
  const byRule = 'event' in rule ? [] : nextDates(rule, occurrence(after), changed.size + 1).map(momentOf).filter((at) => !changed.has(at)).slice(0, 1).map((at) => ({ from: at, at }))
  const next = [...moved, ...byRule].sort((left, right) => left.at - right.at)[0]
  return next && { schedule, agent, skipped: false, ...next }
}
const swap = <Value>(all: readonly Value[], old: Value, next: Value): Value[] => [...new Set(all.map((each) => (each === old ? next : each)))]
/** The same date in the month of a day; a month that is too short gives its last one. */
function dateIn(month: Day, date: Day): Day {
  const [there, last] = [`${month.slice(0, 8)}${date.slice(8)}`, endOf(month, 'month')]
  return there > last ? last : there
}
/**
 * A run at another time, and from now on every one of its kind: the rule as it reads then. What somebody has
 * changed by hand on other days stays: left out stays left out, and moved stays where it was moved to.
 */
export function fromNowOn({ rule, skipped, moved }: Schedule, from: Moment, to: Moment): Pick<Schedule, 'rule' | 'skipped' | 'moved'> | undefined {
  if ('event' in rule || from === to) return undefined
  const [old, next] = [occurrence(from), occurrence(to)]
  /** The day as the rule counts it: in the week, or in the month. */
  const place = (day: Day): number | undefined => (rule.every === 'week' ? weekdayOf(day) : rule.every === 'month' ? Number(day.slice(8)) : undefined)
  const [was, is] = [place(old.day), place(next.day)]
  const days = was === undefined || is === undefined ? rule.days : swap<RuleDay>(rule.days, was, is).sort((left, right) => (typeof left === 'number' && typeof right === 'number' ? left - right : 0))
  const carried = (moment: Moment): Moment => {
    const { day, time } = occurrence(moment)
    const then = was === undefined || is === undefined || place(day) !== was ? day : rule.every === 'week' ? plus(day, { days: is - was }) : dateIn(day, next.day)
    return momentOf({ day: then, time: time === old.time ? next.time : time })
  }
  return {
    rule: { ...rule, days, times: swap(rule.times, old.time, next.time).sort() },
    skipped: [...new Set(skipped.filter((each) => each !== from).map(carried))],
    moved: [...new Map(moved.filter((each) => each.from !== from).map((each) => [carried(each.from), each.to] as const))].map(([at, there]) => ({ from: at, to: there })).filter((each) => each.from !== each.to),
  }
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
