// The only file that knows dates. Everything else counts working days from today; Saturday and Sunday
// are none, and a day at the weekend counts as the Friday before it.
import { Refused } from './refused'

const step = (date: Date, days: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12)
const isWeekend = (date: Date): boolean => date.getDay() % 6 === 0

export interface Calendar {
  /** The working day so many days from today, at noon: whatever the reader's time zone, it is the same day. */
  dateOf(day: number): string
  /** A moment on that day: `moment(-1, '16:12')`. */
  moment(day: number, clock: string): string
  /** Working days between today and a date; refused for a weekend. */
  dayOf(date: string): number
  /** From one working day to a later one as a customer counts it, weekends and all; 0 when it is none. */
  span(from: number, to: number): number
}

export function calendar(now: number): Calendar {
  let today = step(new Date(now), 0)
  while (isWeekend(today)) today = step(today, -1)

  function dateAt(day: number): Date {
    let date = today
    for (let left = Math.abs(day); left > 0;) {
      date = step(date, Math.sign(day))
      if (!isWeekend(date)) left -= 1
    }
    return date
  }
  return {
    // Both at noon: an hour more or less in spring and autumn is no day.
    span: (from, to) => Math.max(0, Math.round((dateAt(to).getTime() - dateAt(from).getTime()) / 86_400_000)),
    dateOf: (day) => dateAt(day).toISOString(),
    moment(day, clock) {
      const date = dateAt(day)
      const [hour = 0, minute = 0] = clock.split(':').map(Number)
      return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute).toISOString()
    },
    dayOf(text) {
      const date = step(new Date(text), 0)
      if (Number.isNaN(date.getTime())) throw new Refused('noDate')
      if (isWeekend(date)) throw new Refused('weekend', { date: date.toISOString() })
      let day = 0
      for (let at = today; at.getTime() !== date.getTime(); at = step(at, Math.sign(date.getTime() - today.getTime()))) if (!isWeekend(at)) day += Math.sign(date.getTime() - today.getTime())
      return day
    },
  }
}
