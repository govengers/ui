// Writing: a message shows at once and then goes on its way; an edit, a deletion and a reaction can be
// taken back. A message that was not taken stays in the list with its text.
import { change, state, type Inverse } from '../state'
import { answered, isOffline, mayChange, Refused } from '../server'
import { callOff, colleaguesHear } from '../script'
import { placeId, threadOf } from '../derive/places'
import type { Decision, Id, Mark, Message, Moment, Place, Reaction } from '../types'
import { newId } from './receive'
import { now, readTo } from './triage'

export interface Sent {
  place: Place
  text: string
  files?: readonly Id[] | undefined
  /** A reply that stands in the channel, too. */
  alsoInChannel?: boolean | undefined
  decision?: Decision | undefined
}

/** Sends a message. The answer deletes it again; `sending` ends when it has arrived or was refused. */
export function sendMessage({ place, text, files, alsoInChannel, decision }: Sent): Inverse & { id: Id; sending: Promise<void> } {
  const words = text.trim()
  if (words === '' && !files?.length && decision === undefined) throw new Refused('nothing')
  const channel = state.conversations[place.conversation]
  if (channel?.kind === 'channel' && channel.archivedAt !== undefined) throw new Refused('archived')
  if (channel?.kind === 'channel' && place.thread === undefined && channel.postOnly?.includes(state.me) === false) throw new Refused('postOnly')
  const id = newId()
  const back = change((rows) => {
    rows.put('messages', {
      id, in: place.conversation, from: state.me, at: now(), text: words, state: isOffline() ? 'waiting' : 'sending',
      ...(place.thread === undefined ? {} : { thread: place.thread }), ...(files?.length ? { files } : {}), ...(decision === undefined ? {} : { decision }), ...(alsoInChannel ? { alsoInChannel: true as const } : {}),
    })
    if (place.thread !== undefined) {
      const thread = threadOf(state, place.thread)
      rows.put('threads', { ...thread, followers: [...new Set([...thread.followers, state.me])] })
    }
    // Whoever answers has read what stands there.
    readTo(rows, place)
    if (state.drafts[placeId(place)]) rows.drop('drafts', placeId(place))
  })
  return Object.assign(() => { callOff(id); back() }, { id, sending: deliver(id) })
}

/** Brings a message to the server, or once more after it failed: it keeps its id, so it is never there twice. */
export async function deliver(id: Id): Promise<void> {
  set(id, isOffline() ? 'waiting' : 'sending')
  if (isOffline()) return
  try {
    await answered()
  } catch {
    return set(id, isOffline() ? 'waiting' : 'failed')
  }
  if (state.messages[id] === undefined) return
  set(id, undefined)
  colleaguesHear(id, 'sent')
}
function set(id: Id, next: Message['state']): void {
  const message = state.messages[id]
  if (message === undefined) return
  const { state: _, ...rest } = message
  state.messages[id] = next === undefined ? rest : { ...rest, state: next }
}
/** What waited for the line goes out when it is back, in the order it was written. */
export function sendWaiting(): void {
  for (const message of Object.values(state.messages)) if (message.state === 'waiting') void deliver(message.id)
}

const own = (id: Id): Message => {
  const message = state.messages[id]
  if (message === undefined || message.deletedAt !== undefined) throw new Refused('gone')
  if (message.from !== state.me) throw new Refused('notYours')
  return message
}

export function editMessage({ id, text }: { id: Id; text: string }): Inverse {
  mayChange()
  if (text.trim() === '') throw new Refused('nothing')
  if (own(id).text === text.trim()) return () => undefined
  return change((rows) => rows.patch('messages', id, { text: text.trim(), editedAt: now() }))
}

/** The place stays marked while there are replies; the text comes back with Undo. */
export function deleteMessage({ id }: { id: Id }): Inverse {
  mayChange()
  own(id)
  callOff(id)
  return change((rows) => rows.patch('messages', id, { deletedAt: now() }))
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

export function scheduleMessage({ place, text, files, at }: { place: Place; text: string; files?: readonly Id[]; at: Moment }): Inverse {
  mayChange()
  if (text.trim() === '' && !files?.length) throw new Refused('nothing')
  if (at <= now()) throw new Refused('past')
  const id = newId()
  const draft = state.drafts[placeId(place)]
  change((rows) => {
    rows.put('scheduled', { id, place, text: text.trim(), at, ...(files?.length ? { files } : {}) })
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
/** Sends what is due; the frame calls it every minute. */
export function sendDue(): void {
  for (const { id, place, text, files } of Object.values(state.scheduled).filter(({ at }) => at <= now())) {
    delete state.scheduled[id]
    sendMessage({ place, text, files })
  }
}
