// The line of time under DayStrip: 24 hours that end now. Places are shares of its length, 0 to 100.

export const day = 24 * 3_600_000

export interface Hour {
  at: Date
  place: number
  /** Where a new date begins. */
  midnight: boolean
  /** Not one of every six hours, or close to an end: its name goes where there is little room. */
  minor: boolean
}
export interface Span { start: number; end: number }

/** Where a moment stands; below 0 it is older than the line. */
export const placeOf = (moment: number, now: number): number => ((moment - now + day) / day) * 100

/** Every third full hour, the ones left out that would touch the ends. */
export function hoursOf(now: number): Hour[] {
  const out: Hour[] = []
  const at = new Date(now - day)
  at.setMinutes(0, 0, 0)
  // By the clock on the wall, so that a day of 23 or 25 hours keeps its full hours.
  for (at.setHours(at.getHours() + 1); at.getTime() < now; at.setHours(at.getHours() + 1)) {
    const place = placeOf(at.getTime(), now)
    if (at.getHours() % 3 === 0 && place > 1 && place < 93) out.push({ at: new Date(at), place, midnight: at.getHours() === 0, minor: at.getHours() % 6 !== 0 || place < (at.getHours() === 0 ? 12 : 6) || place > 78 })
  }
  return out
}

/** The hours in which nobody works, as spans of the line. */
export function nightsOf(now: number, [opens, closes]: readonly [number, number]): Span[] {
  const morning = new Date(now - day)
  morning.setHours(0, 0, 0, 0)
  const wall = (days: number, hour: number): number => new Date(morning).setHours(24 * days + hour)
  return [[0, opens, -1, closes], [1, opens, 0, closes], [2, opens, 1, closes]]
    .map(([to, until, from, since]) => ({ start: Math.max(0, placeOf(wall(from!, since!), now)), end: Math.min(100, placeOf(wall(to!, until!), now)) }))
    .filter(({ start, end }) => end > start)
}

/** Marks with less than `gap` to the one before are one thing to press: beside each other no finger tells them apart. */
export function bunchesOf<Mark extends { place: number }>(marks: readonly Mark[], gap: number): Mark[][] {
  const out: Mark[][] = []
  for (const mark of [...marks].sort((one, other) => one.place - other.place)) {
    const last = out.at(-1)
    if (last && mark.place - last.at(-1)!.place < gap) last.push(mark)
    else out.push([mark])
  }
  return out
}
