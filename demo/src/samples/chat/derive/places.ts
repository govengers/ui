// Conversations and threads: what stands in them, what is new there, what of it is meant for you.
// Unread is always worked out from how far you have read. All functions are pure; `store.ts` keeps
// the answers the frame needs all the time.
import type { Channel, Conversation, Direct, Id, Message, Moment, Person, Place, State, Thread } from '../types'
import { firstName, firstSentence, mentioned } from './text'

/** A place in one word, the key of what is kept about it: the thread's first message, or the conversation. */
export const placeId = ({ conversation, thread }: Place): Id => thread ?? conversation
export const placeOf = (message: Pick<Message, 'in' | 'thread'>): Place => ({ conversation: message.in, ...(message.thread === undefined ? {} : { thread: message.thread }) })

export const byTime = (one: { at: Moment }, other: { at: Moment }): number => (one.at < other.at ? -1 : one.at > other.at ? 1 : 0)

export function personOf(state: State, id: Id): Person {
  const person = state.people[id]
  if (person === undefined) throw new Error(`nobody is called ${id}`)
  return person
}

/** Every message, by the id of its place, the oldest first. A reply that was posted in the channel too stands in both. */
export function messagesByPlace(state: Pick<State, 'messages'>): Map<Id, Message[]> {
  const places = new Map<Id, Message[]>()
  const add = (id: Id, message: Message): void => void (places.get(id)?.push(message) ?? places.set(id, [message]))
  for (const message of Object.values(state.messages).sort(byTime)) {
    add(message.thread ?? message.in, message)
    if (message.thread !== undefined && message.alsoInChannel) add(message.in, message)
  }
  return places
}
/** The messages of a conversation, or the replies of a thread. */
export const messagesAt = (state: Pick<State, 'messages'>, place: Place): Message[] => messagesByPlace(state).get(placeId(place)) ?? []

/** Where the new ones begin when everything from this message on is unread: the first message of a thread is none of its replies. */
export const unreadFrom = (state: Pick<State, 'messages'>, place: Place, message: Id): Id | undefined => (message === place.thread ? messagesAt(state, place).find(({ deletedAt }) => deletedAt === undefined)?.id : message)

export const isChannel = (conversation: Conversation | undefined): conversation is Channel => conversation?.kind === 'channel'
/** You are in it: a direct conversation, or a channel you have a place in. */
export const isMine = (state: State, conversation: Id): boolean => state.conversations[conversation]?.kind === 'direct' || state.seats[conversation] !== undefined
/** The channel of this name in the workspace on screen. Its id is often the name, but a person may have that one. */
export const channelNamed = (state: State, name: string, workspace = state.workspace): Channel | undefined =>
  Object.values(state.conversations).find((each): each is Channel => isChannel(each) && each.workspace === workspace && each.name === name)
export const memberCount = (channel: Channel): number => channel.members.length + channel.others

/** You may write there, and call: not in what is archived, nor where one person posts. */
export function mayWrite(state: State, conversation: Id): boolean {
  const at = state.conversations[conversation]
  return isMine(state, conversation) && !(isChannel(at) && (at.archivedAt !== undefined || at.postOnly?.includes(state.me) === false))
}

export function nameOf(state: State, conversation: Id): string {
  const found = state.conversations[conversation]
  if (found === undefined) return conversation
  if (found.kind === 'channel') return found.name
  return found.people.length === 1 ? personOf(state, found.people[0]!).name : found.people.map((id) => firstName(personOf(state, id))).join(', ')
}

/** The one other person of a direct conversation: their face stands for it. */
export function personIn(state: State, conversation: Id): Person | undefined {
  const found = state.conversations[conversation]
  return found?.kind === 'direct' && found.people.length === 1 ? personOf(state, found.people[0]!) : undefined
}

/** The direct conversation with exactly these people. */
export const directWith = (state: State, people: readonly Id[]): Direct | undefined =>
  Object.values(state.conversations).find((each): each is Direct => each.kind === 'direct' && each.workspace === state.workspace && each.people.length === people.length && people.every((id) => each.people.includes(id)))

export function threadTitle(state: State, id: Id): string {
  const root = state.messages[id]
  return state.threads[id]?.title ?? (root === undefined || root.deletedAt !== undefined ? '' : firstSentence(root.text))
}
/** A thread as it is kept, or as it would begin with a first reply. */
export function threadOf(state: State, id: Id): Thread {
  const root = state.messages[id]
  return state.threads[id] ?? { id, followers: root === undefined ? [] : [...new Set([root.from, ...mentioned(root.text, Object.values(state.people))])] }
}

/** It is meant for this person: written to them, naming them, or waiting for their answer. */
export function addresses(state: State, message: Message, person: Id = state.me): boolean {
  if (message.from === person || message.deletedAt !== undefined) return false
  if (state.conversations[message.in]?.kind === 'direct') return true
  return message.decision?.of === person || mentioned(message.text, Object.values(state.people)).includes(person)
}

export const readUntil = (state: State, id: Id): Moment => state.reads[id]?.until ?? state.lastVisit
export const isNew = (state: State, message: Message, until: Moment): boolean => message.at > until && message.from !== state.me && message.deletedAt === undefined

/** What is new at a place. A thread you do not follow has nothing new for you, unless it names you. */
export function unreadAt(state: State, place: Place, messages: readonly Message[] = messagesAt(state, place)): Message[] {
  const until = readUntil(state, placeId(place))
  const fresh = messages.filter((message) => isNew(state, message, until))
  if (place.thread === undefined || threadOf(state, place.thread).followers.includes(state.me)) return fresh
  return fresh.filter((message) => addresses(state, message))
}

export interface News {
  /** New in the conversation itself: it stands in full weight. */
  messages: number
  /** New and meant for you, in the conversation and its threads: the number beside the name. */
  addressed: number
}
export function newsOf(state: State, conversation: Id, places: ReadonlyMap<Id, Message[]> = messagesByPlace(state)): News {
  if (!isMine(state, conversation)) return { messages: 0, addressed: 0 }
  const main = unreadAt(state, { conversation }, places.get(conversation) ?? [])
  const threads = threadsIn(state, conversation, places).flatMap((thread) => unreadAt(state, { conversation, thread }, places.get(thread) ?? []))
  const all = new Set([...main, ...threads])
  return { messages: main.length, addressed: [...all].filter((message) => addresses(state, message)).length }
}

/** The first messages of the threads in a conversation. */
export function threadsIn(state: State, conversation: Id, places: ReadonlyMap<Id, Message[]> = messagesByPlace(state)): Id[] {
  return [...places.keys()].filter((id) => state.messages[id]?.in === conversation)
}

/** The conversations of the workspace on screen that are yours, channels in your order. */
export function mine(state: State, workspace: Id = state.workspace): Conversation[] {
  const all = Object.values(state.conversations).filter((each) => each.workspace === workspace && isMine(state, each.id) && !(each.kind === 'channel' && each.archivedAt !== undefined))
  return all.sort((one, other) => (state.seats[one.id]?.rank ?? Infinity) - (state.seats[other.id]?.rank ?? Infinity) || 0)
}
