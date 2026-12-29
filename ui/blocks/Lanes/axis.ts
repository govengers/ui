// axis: where a moment stands from left to right, and what is written above it. The range is cut into
// units (an hour, a day, or the whole of a measured run) that are equally wide, so that one number, the
// px of a unit, is the zoom of everything, a day without work can be left out, and the day the clocks
// change is as wide as the others. Pure: nothing here knows the screen.
import { weekNumber } from '../../dates'
import { addDays, dayStart, dayText, hour, minute, type Calendar } from './time'

/** From one day in hours to years in months; `elapsed` counts from the start of a run in its own units. */
export type LaneScale = 'hours' | 'days' | 'weeks' | 'months' | 'elapsed'

/** From `at`, `size` units long. */
export interface Stretch { at: number; size: number }
export interface Tick extends Stretch { key: string; label: string; /** A month without its year, where the one before it has said that. */ plain?: string; /** It is that day, or hour. */ now?: boolean }

export interface Axis {
  scale: LaneScale
  from: number
  to: number
  units: number
  /** Units from the start; what lies outside the range stands at its edge. */
  at: (moment: number) => number
  timeAt: (units: number) => number
  /** Where nobody works. */
  off: Stretch[]
  /** Units before which time is left out: a weekend, a night. */
  breaks: number[]
}

/** The least px of one unit at zoom 1; a short range is stretched over the width there is. */
export const unitWidth: Record<LaneScale, number> = { hours: 44, days: 48, weeks: 16, months: 5, elapsed: 0 }
/** What one press of an arrow key moves, in minutes. */
export const stepMinutes: Record<LaneScale, number> = { hours: 15, days: 1440, weeks: 1440, months: 10_080, elapsed: 0 }

const nextHour = (moment: number): number => moment + hour
const nextDay = (moment: number): number => addDays(moment, 1)

/** `compact` leaves out the days, or hours, that are not worked. */
export function axisOf({ scale, from, to, calendar, compact = false }: { scale: LaneScale; from: number; to: number; calendar: Calendar; compact?: boolean | undefined }): Axis {
  if (scale === 'elapsed') {
    const span = Math.max(1, to - from)
    return { scale, from, to: from + span, units: 1, off: [], breaks: [], at: (moment) => clamp((moment - from) / span, 1), timeAt: (units) => from + units * span }
  }
  const hours = scale === 'hours'
  const isOff = (moment: number): boolean => {
    const open = calendar.hoursOf(moment)
    return open === undefined || (hours && (moment < open[0] || moment >= open[1]))
  }
  // Where each unit begins; without the ones that are left out.
  const starts: number[] = []
  const first = hours ? new Date(from).setMinutes(0, 0, 0) : dayStart(from)
  let end = first
  for (let moment = first; moment < to; moment = end) {
    end = hours ? nextHour(moment) : nextDay(moment)
    if (!compact || !isOff(moment)) starts.push(moment)
  }
  if (starts.length === 0) starts.push(first)
  const last = starts.at(-1)!
  const units = starts.length
  const length = (index: number): number => (hours ? hour : nextDay(starts[index]!) - starts[index]!)
  /** The unit a moment lies in, or the last one before it. */
  const find = (moment: number): number => {
    let low = 0
    let high = units - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (starts[middle]! <= moment) low = middle
      else high = middle - 1
    }
    return low
  }
  const at = (moment: number): number => {
    if (moment <= starts[0]!) return 0
    const index = find(moment)
    // What falls into a gap stands where the next unit begins.
    return Math.min(units, index + Math.min(1, (moment - starts[index]!) / length(index)))
  }
  const timeAt = (place: number): number => {
    const index = Math.min(units - 1, Math.max(0, Math.floor(place)))
    return starts[index]! + (place - index) * length(index)
  }
  const breaks = compact ? starts.flatMap((moment, index) => (index > 0 && moment > starts[index - 1]! + length(index - 1) ? [index] : [])) : []
  return { scale, from: starts[0]!, to: last + length(units - 1), units, at, timeAt, breaks, off: compact ? [] : offOf(starts, isOff, hours, calendar, at) }
}

const clamp = (value: number, most: number): number => Math.min(most, Math.max(0, value))

/** Neighbouring units without work as one stretch; in hours the working day may begin at half past. */
function offOf(starts: readonly number[], isOff: (moment: number) => boolean, hours: boolean, calendar: Calendar, at: (moment: number) => number): Stretch[] {
  const found: Stretch[] = []
  const add = (from: number, to: number): void => {
    if (to <= from) return
    const before = found.at(-1)
    if (before && Math.abs(before.at + before.size - from) < 1e-6) before.size = to - before.at
    else found.push({ at: from, size: to - from })
  }
  if (!hours) {
    starts.forEach((moment, index) => { if (isOff(moment)) add(index, index + 1) })
    return found
  }
  const end = starts.at(-1)! + hour
  for (let day = dayStart(starts[0]!); day < end; day = nextDay(day)) {
    const open = calendar.hoursOf(day)
    if (!open) add(at(day), at(nextDay(day)))
    else {
      add(at(day), at(open[0]))
      add(at(open[1]), at(nextDay(day)))
    }
  }
  return found
}

// ---- What is written above it ----

/** Px a label needs, so that two never touch. */
const room = { time: 52, timeLong: 68, day: 26, dayLong: 52, week: 40, month: 34, group: 92, groupShort: 40, groupWeek: 172, elapsed: 72 }
const clockSteps = [5, 10, 15, 30, 60, 120, 180, 360, 720]
const runSteps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 15e3, 3e4, 6e4, 12e4, 3e5, 6e5, 9e5, 18e5, hour, 2 * hour, 3 * hour, 6 * hour, 12 * hour, 24 * hour]

export interface Head { /** The upper line: the day, the month or the year. */ groups: Tick[]; ticks: Tick[] }

/** `week` writes a week by its number, "Wk 3": then days stand under their weeks, not under their month alone. */
export function headOf(axis: Axis, px: number, locale: string, now?: number, week?: (number: number) => string): Head {
  const say = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(locale, options)
    return (moment: number): string => format.format(moment)
  }
  if (axis.scale === 'elapsed') return { groups: [], ticks: elapsedTicks(axis, px, locale) }
  if (axis.scale === 'hours') {
    // "4 PM" at the full hour, "4:30 PM" between, where a day has two halves.
    const clock = clockOptions(locale)
    const halves = clock.hour === 'numeric'
    const step = (clockSteps.find((minutes) => (minutes / 60) * px >= (halves && minutes < 60 ? room.timeLong : room.time)) ?? 720) * minute
    const [exact, full] = [say(clock), say({ hour: 'numeric' })]
    const time = (moment: number): string => (halves && new Date(moment).getMinutes() === 0 ? full(moment) : exact(moment))
    const long = say({ weekday: 'long', day: 'numeric', month: 'long' })
    const short = say({ weekday: 'short', day: 'numeric' })
    const ticks: Tick[] = []
    for (let day = dayStart(axis.from); day < axis.to; day = nextDay(day)) {
      // By the clock on the wall, so that the ticks stay at 06, 09, 12 on the day the clocks change.
      const start = new Date(day)
      for (let minutes = 0; minutes < 1440; minutes += step / minute) {
        const moment = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, minutes).getTime()
        const place = axis.at(moment)
        // Left out of the axis, or outside of the range: another moment stands there.
        if (moment < axis.from || moment >= axis.to || axis.timeAt(place) !== moment) continue
        ticks.push({ key: `t${moment}`, at: place, size: Math.min(step / hour, axis.units - place), label: time(moment) })
      }
    }
    return { groups: grouped(axis, px, dayStart, nextDay, (moment, wide) => (wide ? long(moment) : short(moment)), now), ticks }
  }
  const month = (moment: number): number => new Date(new Date(moment).getFullYear(), new Date(moment).getMonth(), 1).getTime()
  const nextMonth = (moment: number): number => new Date(new Date(moment).getFullYear(), new Date(moment).getMonth() + 1, 1).getTime()
  const year = (moment: number): number => new Date(new Date(moment).getFullYear(), 0, 1).getTime()
  const nextYear = (moment: number): number => new Date(new Date(moment).getFullYear() + 1, 0, 1).getTime()
  const monthLong = say({ month: 'long', year: 'numeric' })
  const monthShort = say({ month: 'short' })
  const dayOnly = say({ day: 'numeric' })
  const weekdayAndDay = (moment: number): string => `${say({ weekday: 'short' })(moment)} ${dayOnly(moment)}`
  const monthAlone = say({ month: 'long' })
  const months = (): Tick[] => grouped(axis, px, month, nextMonth, (moment, wide) => (wide ? monthLong(moment) : monthShort(moment))).map((tick) => (new Date(axis.timeAt(tick.at)).getMonth() === 0 ? tick : { ...tick, plain: monthAlone(axis.timeAt(tick.at)) }))
  const monday = (moment: number): number => addDays(dayStart(moment), -((new Date(moment).getDay() + 6) % 7))
  const nextMonday = (moment: number): number => addDays(moment, 7)
  const weeks = (say: (number: number) => string) => grouped(axis, px, monday, nextMonday, (moment, wide) => {
    const name = say(weekNumber(dayText(moment)))
    return wide ? `${name}, ${monthLong(moment)}` : name
  }, undefined, room.groupWeek)
  if (px >= room.day) return { groups: week ? weeks(week) : months(), ticks: spans(axis, dayStart, nextDay, (moment) => (px >= room.dayLong ? weekdayAndDay(moment) : dayOnly(moment)), now) }
  if (7 * px >= room.week) return { groups: months(), ticks: spans(axis, monday, nextMonday, dayOnly, undefined) }
  const every = [1, 3, 12].find((count) => count * 30 * px >= room.month) ?? 12
  const quarter = (moment: number): number => new Date(new Date(moment).getFullYear(), Math.floor(new Date(moment).getMonth() / every) * every, 1).getTime()
  return {
    groups: grouped(axis, px, year, nextYear, say({ year: 'numeric' })),
    ticks: spans(axis, quarter, (moment) => new Date(new Date(moment).getFullYear(), new Date(moment).getMonth() + every, 1).getTime(), monthShort, undefined),
  }
}

/** The beginnings that are worth a line through all rows, where nothing is shaded to count by: after what is left out, and
 *  where these would stand as close as a fence, where the upper line of the head changes, else its lower one. */
export function rulesOf(axis: Axis, px: number, locale: string): number[] {
  if (axis.breaks.length > 0 && (axis.units * px) / (axis.breaks.length + 1) >= 64) return axis.breaks
  const { groups, ticks } = headOf(axis, px, locale)
  return (groups.length > 1 ? groups : ticks).map(({ at }) => at).filter((at) => at > 0)
}

/** One tick per stretch from `begin` to `next`, cut at the ends of the range. */
function spans(axis: Axis, begin: (moment: number) => number, next: (moment: number) => number, label: (moment: number) => string, now: number | undefined): Tick[] {
  const found: Tick[] = []
  for (let moment = begin(axis.from); moment < axis.to; moment = next(moment)) {
    const at = axis.at(Math.max(axis.from, moment))
    const size = axis.at(next(moment)) - at
    if (size <= 0) continue
    // A week whose Monday is a holiday begins on the day that is there.
    const shown = moment < axis.from ? axis.from : axis.timeAt(at)
    found.push({ key: `t${moment}`, at, size, label: label(shown), ...(now !== undefined && now >= moment && now < next(moment) ? { now: true } : {}) })
  }
  return found
}
function grouped(axis: Axis, px: number, begin: (moment: number) => number, next: (moment: number) => number, label: (moment: number, wide: boolean) => string, now?: number, long = room.group): Tick[] {
  return spans(axis, begin, next, (moment) => {
    const width = (axis.at(next(begin(moment))) - axis.at(moment)) * px
    return width >= room.groupShort ? label(moment, width >= long) : ''
  }, now)
}

function elapsedTicks(axis: Axis, px: number, locale: string): Tick[] {
  const span = axis.to - axis.from
  const step = runSteps.find((ms) => (ms / span) * px >= room.elapsed) ?? span
  return Array.from({ length: Math.ceil(span / step) }, (_, index) => ({ key: `t${index}`, at: (index * step) / span, size: Math.min(step, span - index * step) / span, label: elapsedText(index * step, locale, step) }))
}

/** The time of day as the scale writes it: "09:42" over a day of 24 hours, "9:42 AM" where it has two halves. */
export function clockOptions(locale: string): { hour: 'numeric' | '2-digit'; minute: '2-digit' } {
  return { hour: new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 === true ? 'numeric' : '2-digit', minute: '2-digit' }
}

/** "0s", "250ms", "1m 30s", "2h": how long after the start, with the letters of `formatSpan` in every language. `step` drops what is always the same. */
export function elapsedText(ms: number, locale: string, step = ms): string {
  const say = (value: number, unit: 'ms' | 's' | 'm' | 'h'): string => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)}${unit}`
  if (ms === 0) return say(0, step < 1000 && step > 0 ? 'ms' : step < hour ? 's' : 'h')
  if (ms < 1000) return say(Math.round(ms), 'ms')
  if (ms < minute) return say(ms / 1000, 's')
  const [large, small] = ms < hour ? ['m', 's'] as const : ['h', 'm'] as const
  const size = ms < hour ? minute : hour
  const rest = Math.round((ms % size) / (size / 60))
  const whole = Math.floor(ms / size)
  return rest === 0 ? say(whole, large) : rest === 60 ? say(whole + 1, large) : `${say(whole, large)} ${String(rest).padStart(2, '0')}${small}`
}
