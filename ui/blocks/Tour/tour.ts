// The stops of a tour and what is remembered of it. A plan mixes going somewhere, waiting and doing;
// a person sees only the places where something is shown or asked of them.
import type { DrivePlan, DriveTarget, PlacedStep } from '../../agent/types'

export interface TourStop {
  target: DriveTarget
  /** What it says to the person. */
  text: string
  /** The page to open first. The stops after it stand wherever the person has come to by then. */
  path?: string | undefined
  /** What moves on: Next, a press on the target, a value in the field, the target itself as soon as it is there, or what the step `brings`. */
  until: 'next' | 'press' | 'value' | 'there' | 'done'
  /** What is there afterwards, where it can be done by hand, by keys or by another way than a press; and the keys that do it. */
  brings?: DriveTarget | undefined
  keys?: readonly string[] | undefined
  /** The thing where the keys begin. */
  from?: DriveTarget | undefined
  /** What the card leaves free beside the target. */
  clear?: DriveTarget | undefined
  /** For a field: what the plan would write. */
  value?: string | undefined
}

const untils: Record<PlacedStep['kind'], TourStop['until']> = { spotlight: 'next', pause: 'press', click: 'press', fill: 'value', wait: 'there', keys: 'done' }

export function stopsOf(plan: DrivePlan): TourStop[] {
  const stops: TourStop[] = []
  let path: string | undefined
  for (const step of plan.steps) {
    if (step.kind === 'navigate') path = step.path
    else {
      stops.push({ target: step.target, text: step.ask ?? step.say ?? '', until: untils[step.kind], ...(path === undefined ? {} : { path }), ...(step.kind === 'fill' ? { value: step.value } : step.kind === 'keys' ? { brings: step.until, keys: step.keys, ...(step.from ? { from: step.from } : {}), ...(step.clear ? { clear: step.clear } : {}) } : step.kind === 'click' && step.until ? { brings: step.until } : {}) })
      path = undefined
    }
  }
  return stops
}

/** What a plan does, without its words: a page that renders again, or changes the language, brings the same tour in a new object. */
export function outlineOf(plan: DrivePlan | null): string {
  return plan === null ? '' : JSON.stringify(stopsOf(plan).map(({ text: _, ...stop }) => stop))
}

/** "Step 2 of 5" counts what the person does or reads, not the waiting between. */
export function countOf(stops: readonly TourStop[], index: number): { step: number; total: number } {
  const counted = (list: readonly TourStop[]): number => list.filter(stop => stop.until !== 'there').length
  return { step: Math.max(1, counted(stops.slice(0, index + 1))), total: counted(stops) }
}

const place = (key: string): string => `ui.tour.${key}`

/** Storage may be off or full; a tour then only forgets. */
function quietly<T>(act: () => T): T | undefined {
  try {
    return act()
  } catch {
    return undefined
  }
}

interface Kept { outline: string; index: number; path?: string | undefined }

/** The stop a tour stood at when its page went away, and that page, as long as it is still the same tour. */
export function keptOf(key: string, outline: string): Kept | undefined {
  const kept = quietly(() => JSON.parse(sessionStorage.getItem(place(key)) ?? 'null') as Kept | null)
  return kept?.outline === outline ? kept : undefined
}

export function keep(key: string, kept: Kept): void {
  quietly(() => { sessionStorage.setItem(place(key), JSON.stringify(kept)) })
}

/** Finished or left: it does not start by itself again. */
export function settle(key: string): void {
  quietly(() => {
    sessionStorage.removeItem(place(key))
    localStorage.setItem(place(key), 'seen')
  })
}

/** Whether this browser has finished or left the tour with that `remember` key: `:plan="tourSeen('orders') ? null : plan"`. */
export function tourSeen(key: string): boolean {
  return quietly(() => localStorage.getItem(place(key)) !== null) ?? false
}

/** It may start again by itself. */
export function forgetTour(key: string): void {
  quietly(() => {
    sessionStorage.removeItem(place(key))
    localStorage.removeItem(place(key))
  })
}
