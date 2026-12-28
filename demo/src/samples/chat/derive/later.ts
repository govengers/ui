// When something put aside can come back: the times offered at this moment, none that is past or stands
// there twice.
import { dayAt, later, nextMonday, weekdayOf } from '../time'
import type { Moment } from '../types'

/** The words are in messages.ts (chat.item.*). */
export interface LaterTime { kind: 'in1h' | 'today' | 'tomorrow' | 'monday'; at: Moment }

export function laterTimes(now: Moment): LaterTime[] {
  const hour = later(now, 60)
  const afternoon = dayAt(now, 0, '16:00')
  return [
    { kind: 'in1h', at: hour },
    ...(hour < afternoon ? [{ kind: 'today' as const, at: afternoon }] : []),
    { kind: 'tomorrow', at: dayAt(now, 1, '08:00') },
    ...(weekdayOf(now) === 7 ? [] : [{ kind: 'monday' as const, at: nextMonday(now, '08:00') }]),
  ]
}
