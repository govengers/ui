// The start view, worked out: who waits for you and why, what you follow, what came back, what is done.
import type { Id, Item, Message, Moment, Person, Place, State } from '../types'
import { isOver, openIn } from './decisions'
import { addresses, byTime, isMine, messagesByPlace, personOf, placeId, placeOf, threadOf, unreadAt } from './places'
import { questionIn } from './text'

/** Why a conversation stands in the list. The words are made of it in messages.ts (chat.reason.*). */
export type Reason =
  | { kind: 'decide'; amount: number | undefined; until: Moment }
  | { kind: 'asks'; question: string }
  | { kind: 'named' }
  | { kind: 'direct'; count: number; guest: boolean }
  | { kind: 'returned'; at: Moment }
  | { kind: 'kept'; at: Moment | undefined }
  | { kind: 'answered'; at: Moment; own: Message }
  | { kind: 'decided'; status: 'approved' | 'declined'; at: Moment }
  | { kind: 'expired'; at: Moment }

export interface Entry {
  /** The item's id. */
  id: Id
  item: Item
  place: Place
  /** The message it is about: the one that asks, or the last one. */
  message: Message
  person: Person
  /** New messages there. */
  unread: number
  reason: Reason
}
export interface Following { id: Id; place: Place; message: Message; person: Person; unread: number }

type Places = ReadonlyMap<Id, Message[]>

/** Later that has come: it waits again. */
export const isDue = (item: Item, now: Moment): boolean => item.state === 'later' && item.until !== undefined && item.until <= now
export const placeOfItem = (item: Pick<Item, 'conversation' | 'thread'>): Place => ({ conversation: item.conversation, ...(item.thread === undefined ? {} : { thread: item.thread }) })

/** The place that is put aside with this message: a question for you, and the first message of a thread that waits, stand for all of it. Any other is kept by itself. */
export function standsFor(state: State, message: Message): Place | undefined {
  if (openIn([message], state.me)) return placeOf(message)
  const item = state.items[message.id]
  return item?.thread === undefined || item.message !== undefined ? undefined : placeOfItem(item)
}

const itemsIn = (state: State, workspace: Id): Item[] => Object.values(state.items).filter((item) => state.conversations[item.conversation]?.workspace === workspace && isMine(state, item.conversation))

/** For you: what asks for an answer with a deadline first, then the newest. */
export function waiting(state: State, now: Moment, workspace: Id = state.workspace, places: Places = messagesByPlace(state)): Entry[] {
  const entries = itemsIn(state, workspace).filter((item) => item.state === 'waiting' || isDue(item, now)).flatMap((item) => entryOf(state, item, places) ?? [])
    // It came back because you wanted it to: that says more than what it was about, unless an answer is due or was given.
    .map((entry) => (entry.item.state === 'later' && entry.reason.kind !== 'decide' && !isAnswered(entry) ? { ...entry, reason: { kind: 'returned' as const, at: entry.item.until! } } : entry))
  const until = (entry: Entry): Moment => dueOf(entry) ?? '9'
  return entries.sort((one, other) => (until(one) < until(other) ? -1 : until(one) > until(other) ? 1 : -byTime(one.message, other.message)))
}
/** Until when it wants an answer. */
export const dueOf = ({ reason }: Pick<Entry, 'reason'>): Moment | undefined => (reason.kind === 'decide' ? reason.until : undefined)
/** Answered, decided, or nobody can answer it any more: it stands there until you are done with it, and needs nothing more from you. */
export const isAnswered = ({ reason }: Pick<Entry, 'reason'>): boolean => reason.kind === 'answered' || reason.kind === 'decided' || reason.kind === 'expired'
/** How many conversations need you: the count in the navigation. */
export const waitingCount = (state: State, now: Moment, workspace: Id = state.workspace): number => waiting(state, now, workspace).filter((entry) => !isAnswered(entry)).length

/** The next to come back first, then those without a time. */
export function putAside(state: State, now: Moment, places: Places = messagesByPlace(state)): Entry[] {
  return itemsIn(state, state.workspace).filter((item) => item.state === 'later' && !isDue(item, now)).flatMap((item) => entryOf(state, item, places) ?? [])
    .map((entry) => ({ ...entry, reason: { kind: 'kept' as const, at: entry.item.until } }))
    .sort((one, other) => ((one.item.until ?? '9') < (other.item.until ?? '9') ? -1 : 1))
}
/** The last one done first. */
export function finished(state: State, places: Places = messagesByPlace(state)): Entry[] {
  return itemsIn(state, state.workspace).filter((item) => item.state === 'done').flatMap((item) => entryOf(state, item, places) ?? [])
    .sort((one, other) => ((one.item.since ?? '') > (other.item.since ?? '') ? -1 : 1))
}

/** The rows in the order they already have on the screen: what comes back takes its old place, what is new goes where it belongs. */
export function keepOrder(shown: readonly Id[], now: readonly Id[]): Id[] {
  const order = [...shown]
  now.forEach((id, index) => {
    if (order.includes(id)) return
    const after = now.slice(index + 1).find((other) => order.includes(other))
    order.splice(after === undefined ? order.length : order.indexOf(after), 0, id)
  })
  return order
}

function entryOf(state: State, item: Item, places: Places): Entry | undefined {
  const place = placeOfItem(item)
  const messages = places.get(placeId(place)) ?? []
  const about = item.message === undefined ? undefined : state.messages[item.message]
  const { message, reason } = about === undefined ? whyAt(state, messages) : { message: about, reason: { kind: 'kept', at: undefined } as const }
  if (message === undefined || message.deletedAt !== undefined) return undefined
  return {
    id: item.id, item, place, message, person: personOf(state, message.from),
    unread: unreadAt(state, place, messages).length, reason,
  }
}

/** What a place wants from you, and the message that says so. */
function whyAt(state: State, messages: readonly Message[]): { message: Message | undefined; reason: Reason } {
  const present = messages.filter((message) => message.deletedAt === undefined)
  const open = openIn(present, state.me)
  if (open) return { message: open, reason: { kind: 'decide', amount: open.decision.amount, until: open.decision.until } }

  // What has not arrived has answered nobody.
  const own = present.filter(({ from, state: way }) => from === state.me && way === undefined).at(-1)
  const toMe = present.filter((message) => addresses(state, message) && !isOver(message))
  const decided = toMe.filter(({ decision }) => decision?.decidedAt !== undefined).at(-1)
  const answeredAt = [own?.at ?? '', decided?.decision?.decidedAt ?? ''].sort().at(-1)!
  const unanswered = toMe.filter(({ at }) => at > answeredAt)
  // What was already there yesterday is no news; without news it is what waits.
  const recent = unanswered.filter(({ at }) => at > state.lastVisit)
  const asking = recent.length > 0 ? recent : unanswered
  const last = asking.at(-1)
  if (last !== undefined) {
    if (state.conversations[last.in]?.kind === 'direct') return { message: last, reason: { kind: 'direct', count: asking.length, guest: personOf(state, last.from).guest === true } }
    const question = questionIn(last.text)
    return { message: last, reason: question === undefined ? { kind: 'named' } : { kind: 'asks', question } }
  }
  // Its time went by without an answer, and nobody has asked again.
  const missed = present.filter((message) => message.decision?.of === state.me && message.decision.status === 'expired' && message.at > answeredAt).at(-1)
  if (missed !== undefined) return { message: missed, reason: { kind: 'expired', at: missed.decision!.until } }
  if (decided?.decision?.decidedAt !== undefined && decided.decision.decidedAt >= (own?.at ?? '')) return { message: decided, reason: { kind: 'decided', status: decided.decision.status === 'declined' ? 'declined' : 'approved', at: decided.decision.decidedAt } }
  // Answered: the line shows who you answered, not yourself.
  const other = present.filter(({ from }) => from !== state.me).at(-1) ?? present.at(-1)
  return { message: other, reason: own === undefined ? { kind: 'named' } : { kind: 'answered', at: own.at, own } }
}

/** Channels and threads you follow that have news and do not wait for you already; the newest first. */
export function following(state: State, now: Moment, places: Places = messagesByPlace(state)): Following[] {
  return news(state, now, places).filter(({ place }) => (place.thread === undefined ? state.seats[place.conversation]?.followed === true : threadOf(state, place.thread).followers.includes(state.me)))
}
/** The other channels with news: one line that says how many. */
export function others(state: State, now: Moment, places: Places = messagesByPlace(state)): Following[] {
  const shown = new Set(following(state, now, places).map(({ id }) => id))
  return news(state, now, places).filter(({ id }) => !shown.has(id))
}

function news(state: State, now: Moment, places: Places): Following[] {
  const waits = new Set(waiting(state, now, state.workspace, places).map(({ place }) => placeId(place)))
  return [...places].flatMap(([id, messages]) => {
    const conversation = state.messages[id]?.in ?? id
    const place: Place = id === conversation ? { conversation } : { conversation, thread: id }
    if (waits.has(id) || state.conversations[conversation]?.workspace !== state.workspace || !isMine(state, conversation)) return []
    const fresh = unreadAt(state, place, messages)
    const message = fresh.at(-1)
    return message === undefined ? [] : [{ id, place, message, person: personOf(state, message.from), unread: fresh.length }]
  }).sort((one, other) => -byTime(one.message, other.message))
}
