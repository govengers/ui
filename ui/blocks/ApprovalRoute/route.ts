// The rules of a route: people in steps, one or all of a step have to agree, then the next one begins.
// Where it stands is worked out from the answers, so a page cannot say two different things.

export interface RoutePerson {
  name: string
  src?: string | undefined
  /** What this person decided; nothing while they have not. */
  answer?: 'approved' | 'sentBack' | undefined
  /** ISO time of the answer. */
  at?: string | undefined
  comment?: string | undefined
  /** Whose place this person took, and why. */
  handedFrom?: { name: string; reason?: string | undefined; at?: string | undefined } | undefined
  /** ISO time of the last reminder. */
  remindedAt?: string | undefined
}

export interface RouteStep {
  people: readonly RoutePerson[]
  /** Who has to agree when there is more than one: everybody (default), or any one of them. */
  need?: 'all' | 'one' | undefined
  /** What this step is about, when the people do not say it: "Budget". */
  title?: string | undefined
}

/** done: agreed. waiting: its turn. back: somebody here sent it back, it waits for the one who asked. next: not yet. */
export type StepState = 'done' | 'waiting' | 'back' | 'next'

export interface RouteStanding {
  states: StepState[]
  /** The step it stands at; the number of steps when all have agreed. */
  at: number
  /** ISO time since when it stands there. */
  since: string | undefined
}

/** A step nobody was chosen for has not agreed. */
export const isDone = ({ people, need }: RouteStep): boolean =>
  need === 'one' ? people.some(({ answer }) => answer === 'approved') : people.length > 0 && people.every(({ answer }) => answer === 'approved')

export function standingOf(steps: readonly RouteStep[], askedAt?: string): RouteStanding {
  const open = steps.findIndex((step) => !isDone(step))
  const at = open < 0 ? steps.length : open
  const back = steps[at]?.people.find(({ answer }) => answer === 'sentBack')
  const states = steps.map((_, index): StepState => (index < at ? 'done' : index > at ? 'next' : back ? 'back' : 'waiting'))
  // It came here with the last answer anybody gave, also one that sent it back to this step.
  // A time nobody wrote down is not told either: "asked 5 days ago" would blame them for the days of the one before.
  const known = steps.slice(0, at).every((step) => shownIn(step).every((person) => person.at !== undefined))
  const since = back ? back.at : !known ? undefined : latest([askedAt, ...steps.flatMap(({ people }, index) => (index === at ? [] : people.map((person) => person.at)))])
  return { states, at, since }
}
const latest = (moments: readonly (string | undefined)[]): string | undefined => moments.filter((moment) => moment !== undefined).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1)

/** Since when this person has it: since it came to their step, or since they took over from somebody. */
export const heldSince = (person: RoutePerson, since: string | undefined): string | undefined => latest([since, person.handedFrom?.at])

/** Who has it now: those whose answer is missing, or, sent back, the one who asked. */
export function waitingFor(steps: readonly RouteStep[], askedBy?: { name: string; src?: string | undefined }): RoutePerson[] {
  const { states, at } = standingOf(steps)
  if (states[at] === 'back') return askedBy ? [askedBy] : []
  return states[at] === 'waiting' ? steps[at]!.people.filter(({ answer }) => answer !== 'approved') : []
}

/** Who a step shows: where one was enough, only that one once it is done. */
export function shownIn(step: RouteStep): readonly RoutePerson[] {
  return step.need === 'one' && isDone(step) ? step.people.filter(({ answer }) => answer === 'approved') : step.people
}

/** The faces of a step where only so many fit: who sent it back, then those it waits for, then those who have agreed, all in their order. */
export function facesOf(step: RouteStep, room: number): readonly RoutePerson[] {
  const people = shownIn(step)
  if (people.length <= room) return people
  const shown = new Set((['sentBack', undefined, 'approved'] as const).flatMap((wanted) => people.filter(({ answer }) => answer === wanted)).slice(0, room))
  return people.filter((person) => shown.has(person))
}

/** "Jonas Behrends, Leyla Sandkamp and Marta Wieczorek", in the language of the page. */
export const namesOf = (people: readonly { name: string }[], locale: string, type: 'conjunction' | 'disjunction' = 'conjunction'): string =>
  new Intl.ListFormat(locale, { type }).format(people.map(({ name }) => name))
