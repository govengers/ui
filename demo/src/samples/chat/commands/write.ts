// Writing: a message shows at once and then goes on its way; an edit, a deletion and a reaction can be
// taken back. A message that was not taken stays in the list with its text.
import { change, state, type Inverse, type Writer } from '../state'
import { answered, isOffline, mayChange, Refused } from '../server'
import { callOff, colleaguesHear } from '../script'
import { isSettled } from '../derive/decisions'
import { placeId } from '../derive/places'
import { firstSentence } from '../derive/text'
import type { Decision, Id, Mark, Message, Moment, Place, Reaction } from '../types'
import { newId, told } from './receive'
import { changeThread } from './thread'
import { now } from './triage'

export interface Sent {
  place: Place
  text: string
  files?: readonly Id[] | undefined
  /** A reply that stands in the channel, too. */
  alsoInChannel?: boolean | undefined
  decision?: Decision | undefined
  /** It does not come from the field, but was written earlier or elsewhere: what stands there now stays there, and what is new there is still unread. */
  keepsDraft?: boolean | undefined
  /** The server took it together with the file it carries: it is not on its way any more. */
  arrived?: boolean | undefined
}

/** Sends a message. The answer deletes it again; `sending` ends when it has arrived or was refused. */
export function sendMessage({ place, text, files, alsoInChannel, decision, keepsDraft, arrived }: Sent): Inverse & { id: Id; sending: Promise<void> } {
  const words = text.trim()
  if (words === '' && !files?.length && decision === undefined) throw new Refused('nothing')
  const channel = state.conversations[place.conversation]
  if (channel?.kind === 'channel' && channel.archivedAt !== undefined) throw new Refused('archived')
  if (channel?.kind === 'channel' && place.thread === undefined && channel.postOnly?.includes(state.me) === false) throw new Refused('postOnly')
  const id = newId()
  const back = change((rows) => {
    rows.put('messages', {
      id, in: place.conversation, from: state.me, at: now(), text: words, ...(arrived ? {} : { state: isOffline() ? 'waiting' as const : 'sending' as const }),
      ...(place.thread === undefined ? {} : { thread: place.thread }), ...(files?.length ? { files } : {}), ...(decision === undefined ? {} : { decision }), ...(alsoInChannel ? { alsoInChannel: true as const } : {}),
    })
    if (place.thread !== undefined) {
      changeThread(rows, place.thread, ({ followers }) => ({ followers: [...new Set([...followers, state.me])] }))
    }
    if (!keepsDraft && state.drafts[placeId(place)]) rows.drop('drafts', placeId(place))
  })
  if (arrived) colleaguesHear(id, 'sent')
  return Object.assign(() => { callOff(id); back() }, { id, sending: arrived ? Promise.resolve() : deliver(id) })
}

/** Brings a message to the server, or once more after it failed: it keeps its id, so it is never there twice. */
export async function deliver(id: Id): Promise<void> {
  set(id, isOffline() ? 'waiting' : 'sending')
  if (isOffline()) return
  try {
    await answered()
  } catch {
    set(id, isOffline() ? 'waiting' : 'failed')
    if (!isOffline() && state.messages[id]?.deletedAt === undefined) told(id, 'refused')
    return
  }
  if (state.messages[id] === undefined) return
  set(id, undefined)
  // Deleted on its way: nobody answers what nobody can read.
  if (state.messages[id].deletedAt === undefined) colleaguesHear(id, 'sent')
}
function set(id: Id, next: Message['state']): void {
  const message = state.messages[id]
  if (message === undefined) return
  const { state: _, ...rest } = message
  state.messages[id] = next === undefined ? rest : { ...rest, state: next }
}
/** What waited for the line goes out when it is back, in the order it was written. */
export function sendWaiting(): void {
  for (const { id, state: way, deletedAt } of Object.values(state.messages)) if (way === 'waiting' && deletedAt === undefined) void deliver(id)
}

const own = (id: Id): Message => {
  const message = state.messages[id]
  if (message === undefined || message.deletedAt !== undefined) throw new Refused('gone')
  if (message.from !== state.me) throw new Refused('notYours')
  return message
}

export function editMessage({ id, text }: { id: Id; text: string }): Inverse {
  mayChange()
  const message = own(id)
  // Of a talk one changes what was noted down; it may have none.
  if (message.call === undefined && text.trim() === '') throw new Refused('nothing')
  saveEdit({ id, text: undefined })
  if ((message.call?.notes ?? message.text) === text.trim()) return () => undefined
  return change((rows) => {
    rows.patch('messages', id, { ...(message.call === undefined ? { text: text.trim() } : { call: { ...message.call, notes: text.trim() } }), editedAt: now() })
    if (message.call === undefined) ledTo(rows, message, firstSentence(text))
  })
}
/** What is typed over a message and not saved: it stays with it when the conversation is closed. `undefined` drops it. */
export const editId = (message: Id): Id => `edit ${message}`
export const saveEdit = ({ id, text }: { id: Id; text: string | undefined }): Inverse => saveAside(editId(id), text)
/** What is being written anywhere else than in the field of a place. */
export const saveAside = (id: Id, text: string | undefined): Inverse => change((rows) => (text === undefined ? rows.drop('drafts', id) : rows.put('drafts', { id, text, files: [] })))
/** What a thread led to says what its message says, and goes when that is deleted. */
function ledTo(rows: Writer, { id, thread, text: before }: Message, text: string | undefined): void {
  const outcome = thread === undefined ? undefined : state.threads[thread]?.outcome
  if (outcome?.message === id && outcome.status === undefined && outcome.text === firstSentence(before)) changeThread(rows, thread!, () => ({ outcome: text === undefined ? undefined : { ...outcome, text } }))
}

/** The place stays marked while there are replies; the text comes back with Undo. What never got there goes without the server. */
export function deleteMessage({ id }: { id: Id }): Inverse {
  const message = own(id)
  if (message.state === undefined) mayChange()
  if (isSettled(message)) throw new Refused('settled')
  callOff(id)
  const back = change((rows) => {
    rows.patch('messages', id, { deletedAt: now() })
    ledTo(rows, message, undefined)
  })
  // What waited for the line was held back meanwhile; brought back it goes on its way.
  return () => { back(); if (state.messages[id]?.state === 'waiting') void deliver(id) }
}

const longest = 16
const same = (one: Reaction['mark'], other: Reaction['mark']): boolean => (typeof one === 'string' || typeof other === 'string' ? one === other : one.word.toLowerCase() === other.word.toLowerCase())

/** Adds your mark or word, or takes it away when it is there. */
export function toggleReaction({ id, mark, by = state.me }: { id: Id; mark: Mark | { word: string }; by?: Id }): Inverse {
  mayChange()
  if (typeof mark === 'object' && (mark.word.trim() === '' || mark.word.trim().length > longest)) throw new Refused('word', { n: longest })
  const flip = (): void => {
    const message = state.messages[id]
    if (message === undefined) return
    const all = message.reactions ?? []
    const there = all.find((reaction) => same(reaction.mark, mark))
    const next = there === undefined ? [...all, { mark, by: [by] }]
      : all.flatMap((reaction) => (reaction !== there ? [reaction] : there.by.includes(by) ? (there.by.length > 1 ? [{ mark: there.mark, by: there.by.filter((each) => each !== by) }] : []) : [{ mark: there.mark, by: [...there.by, by] }]))
    const { reactions: _, ...rest } = message
    state.messages[id] = next.length === 0 ? rest : { ...rest, reactions: next }
  }
  flip()
  // Taking it back leaves what others pressed meanwhile.
  return flip
}

/** What is typed and not sent, per place: it waits there, and the list shows a pencil. */
export function saveDraft({ place, text, files = [] }: { place: Place; text: string; files?: readonly Id[] }): Inverse {
  const id = placeId(place)
  return change((rows) => (text.trim() === '' && files.length === 0 ? rows.drop('drafts', id) : rows.put('drafts', { id, text, files })))
}

/** What was refused or was to go out later comes back into the field, before what is written there by now. */
export function writeAgain({ place, text, files = [] }: { place: Place; text: string; files?: readonly Id[] | undefined }): Inverse {
  const draft = state.drafts[placeId(place)]
  return saveDraft({ place, text: [text, draft?.text ?? ''].filter((each) => each.trim() !== '').join('\n\n'), files: [...new Set([...files, ...(draft?.files ?? [])])] })
}

export function scheduleMessage({ place, text, files, alsoInChannel, at }: Pick<Sent, 'place' | 'text' | 'files' | 'alsoInChannel'> & { at: Moment }): Inverse {
  mayChange()
  if (text.trim() === '' && !files?.length) throw new Refused('nothing')
  if (at <= now()) throw new Refused('past')
  const id = newId()
  const draft = state.drafts[placeId(place)]
  change((rows) => {
    rows.put('scheduled', { id, place, text: text.trim(), at, ...(files?.length ? { files } : {}), ...(alsoInChannel ? { alsoInChannel: true as const } : {}) })
    rows.drop('drafts', placeId(place))
  })
  return () => {
    if (state.scheduled[id] === undefined) return // It went out, or came back by hand.
    cancelScheduled({ id })
    if (draft !== undefined) writeAgain({ place, ...draft })
  }
}
export function cancelScheduled({ id }: { id: Id }): Inverse {
  mayChange()
  return change((rows) => rows.drop('scheduled', id))
}
/** Sends what is due; the frame calls it every minute. What can no longer go there comes back into the field. */
export function sendDue(): void {
  for (const { id, at, ...message } of Object.values(state.scheduled)) {
    if (at > now()) continue
    delete state.scheduled[id]
    try {
      sendMessage({ ...message, keepsDraft: true })
    } catch {
      writeAgain(message)
    }
  }
}
