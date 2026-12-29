// Your own list of channels: its headings in their order, what stands under each, and which seat a place
// in it is, for moveChannel().
import type { Id, Seat, State } from '../types'
import { isChannel } from './places'

export interface ListSection { section: string; ids: Id[] }
/** A place in the list: under a heading, so many others above it. */
export interface Spot { section: string; at: number }

/** Your seats of the workspace on screen in the order you gave them; what is archived is not in the list. */
const seats = (state: State): Seat[] => Object.values(state.seats).filter(({ id }) => {
  const channel = state.conversations[id]
  return isChannel(channel) && channel.workspace === state.workspace && channel.archivedAt === undefined
}).sort((one, other) => one.rank - other.rank)

export function sectionsOf(state: State): ListSection[] {
  const sections = new Map<string, Id[]>()
  for (const { id, section } of seats(state)) sections.set(section, [...(sections.get(section) ?? []), id])
  return [...sections].map(([section, ids]) => ({ section, ids }))
}

/** Where a channel stands now. */
export function spotOf(state: State, id: Id): Spot | undefined {
  const found = sectionsOf(state).find(({ ids }) => ids.includes(id))
  return found && { section: found.section, at: found.ids.indexOf(id) }
}
/** Every place it could have, from the top down, itself left out of the count. */
export const spotsFor = (state: State, id: Id): Spot[] =>
  sectionsOf(state).flatMap(({ section, ids }) => Array.from({ length: ids.filter((other) => other !== id).length + 1 }, (_, at) => ({ section, at })))

/** The channel that comes right after this place, for `before` of moveChannel(); null is the end of the list. */
export function beforeAt(state: State, id: Id, { section, at }: Spot): Id | null {
  const all = seats(state).filter((seat) => seat.id !== id)
  const there = all.filter((seat) => seat.section === section)
  if (there[at] !== undefined) return there[at].id
  // The end of a heading is before the next one, or that one would change places with it.
  const last = there.at(-1)
  return last === undefined ? null : all[all.indexOf(last) + 1]?.id ?? null
}
