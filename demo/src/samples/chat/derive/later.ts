// When something put aside can come back: the times offered at this moment, none that is past or stands
// there twice.
import { dayAt, later, nextMonday, weekdayOf } from '../time'
import type { Moment } from '../types'

/** The words are in messages.ts (chat.item.*). */
export interface LaterTime { kind: 'in1h' | 'today' | 'tomorrow' | 'monday' | 'before'; at: Moment }

/** Minutes it takes to read a question again and to answer it; close to the end fewer have to do. */
const early = [15, 5]

/** `due`: until when it wants an answer. Until then nothing is offered that would come back after it, in the last minutes nothing at all. */
export function laterTimes(now: Moment, due?: Moment): LaterTime[] {
  const times = usualTimes(now)
  if (due === undefined || due <= now) return times
  const before = early.map((minutes) => later(due, -minutes)).find((at) => at > now)
  return before === undefined ? [] : [...times.filter(({ at }) => at < before), { kind: 'before', at: before }]
}

function usualTimes(now: Moment): LaterTime[] {
  const hour = later(now, 60)
  const afternoon = dayAt(now, 0, '16:00')
  return [
    { kind: 'in1h', at: hour },
    ...(hour < afternoon ? [{ kind: 'today' as const, at: afternoon }] : []),
    { kind: 'tomorrow', at: dayAt(now, 1, '08:00') },
    ...(weekdayOf(now) === 7 ? [] : [{ kind: 'monday' as const, at: nextMonday(now, '08:00') }]),
  ]
}
