// The channels of a workspace as somebody looks for them: which there are, who is in them, what was said
// last, and in which of them a word was said. What is private and not yours is not there at all.
import type { Channel, Id, Message, State } from '../types'
import { spoken } from './search'
import { holds } from './text'
import { byTime, isChannel, isMine, memberCount } from './places'

export interface Room {
  id: Id
  channel: Channel
  joined: boolean
  people: number
  /** The newest message, in the channel or in one of its threads. */
  last: Message | undefined
}
export type RoomView = 'all' | 'archived'

/** Nobody has to let you in, and somebody still writes there. */
export function mayJoin(state: State, id: Id): boolean {
  const channel = state.conversations[id]
  return isChannel(channel) && !channel.private && channel.archivedAt === undefined && !isMine(state, id)
}

/** Every message that got there by its channel, the oldest first: threads belong to the channel here. */
function messagesByRoom(state: State): Map<Id, Message[]> {
  const rooms = new Map<Id, Message[]>()
  for (const message of Object.values(state.messages).sort(byTime)) {
    if (message.deletedAt === undefined && message.state === undefined) void (rooms.get(message.in)?.push(message) ?? rooms.set(message.in, [message]))
  }
  return rooms
}

/** By name. */
export function roomsOf(state: State): Room[] {
  const said = messagesByRoom(state)
  return Object.values(state.conversations)
    .filter((each): each is Channel => isChannel(each) && each.workspace === state.workspace && (!each.private || isMine(state, each.id)))
    .map((channel) => ({ id: channel.id, channel, joined: isMine(state, channel.id), people: memberCount(channel), last: said.get(channel.id)?.at(-1) }))
    .sort((one, other) => one.channel.name.localeCompare(other.channel.name))
}
/** An archived channel stands with the archived ones only, joined or not. */
export const isIn = (room: Room, view: RoomView): boolean => (view === 'archived') === (room.channel.archivedAt !== undefined)

export interface FoundRoom extends Room {
  /** Found by its name or its purpose, or by what somebody said there. */
  by: 'name' | 'said'
  /** The newest message that says it, and how many do. */
  said: Message | undefined
  times: number
}
/** Whose name holds the words first, then whose purpose does, then where they were said, the newest first. */
export function findRooms(state: State, query: string): FoundRoom[] {
  const words = messagesByRoom(state)
  const found = roomsOf(state).flatMap((room): FoundRoom[] => {
    const said = (words.get(room.id) ?? []).filter((message) => holds(query, spoken(state, message)))
    const named = holds(query, room.channel.name, room.channel.purpose)
    return named || said.length > 0 ? [{ ...room, by: named ? 'name' : 'said', said: said.at(-1), times: said.length }] : []
  })
  const rank = ({ by, channel }: FoundRoom): number => (by === 'said' ? 2 : holds(query, channel.name) ? 0 : 1)
  return found.sort((one, other) => rank(one) - rank(other) || (one.by === 'said' ? -byTime(one.said!, other.said!) : 0))
}
