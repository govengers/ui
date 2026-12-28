// A talk in a conversation. One runs at a time, and it goes on whatever is on the screen. No sound,
// camera or screen is used.
import { change, state, type Inverse } from '../state'
import { isChannel } from '../derive/places'
import { mayChange, Refused } from '../server'
import { callOff, colleaguesHear } from '../script'
import { dateOf } from '../time'
import type { Huddle, Id } from '../types'
import { newId } from './receive'
import { now } from './triage'

/** The talk that runs, wherever. */
export const huddle = (): Huddle | undefined => Object.values(state.huddles)[0]
const running = (): Huddle => {
  const found = huddle()
  if (found === undefined) throw new Refused('gone')
  return found
}

/** Calls: in a channel you wait there, somebody you call directly has to answer. */
export function startHuddle({ conversation }: { conversation: Id }): Inverse {
  mayChange()
  if (huddle() !== undefined) throw new Refused('talking')
  const room = isChannel(state.conversations[conversation])
  const back = change((rows) => rows.put('huddles', { id: conversation, state: room ? 'running' : 'calling', people: [state.me], muted: false, ...(room ? { startedAt: now() } : {}) }))
  colleaguesHear(conversation, 'called')
  return () => { callOff(conversation); back() }
}
export function muteHuddle({ muted }: { muted: boolean }): Inverse {
  return change((rows) => rows.patch('huddles', running().id, { muted }))
}
export function inviteToHuddle({ person }: { person: Id }): Inverse {
  mayChange()
  const { id, people } = running()
  return change((rows) => rows.patch('huddles', id, { people: [...new Set([...people, person])] }))
}
/** Shows a file to everybody in the talk; `null` ends it. */
export function shareInHuddle({ file }: { file: Id | null }): Inverse {
  mayChange()
  return change((rows) => rows.patch('huddles', running().id, { file: file ?? undefined }))
}
/** Notes belong to the conversation and stay after the talk. */
export function saveHuddleNotes({ conversation, text }: { conversation: Id; text: string }): Inverse {
  return change((rows) => rows.put('notes', { id: conversation, text }))
}
/** Ends it for two, leaves it for more. The conversation keeps how long it was, who was there and the notes. */
export function leaveHuddle(): Inverse {
  const { id, startedAt, people } = running()
  callOff(id)
  return change((rows) => {
    rows.drop('huddles', id)
    if (startedAt === undefined || people.length < 2) return
    const at = now()
    rows.put('messages', { id: newId(), in: id, from: state.me, at, text: '', call: { seconds: Math.round((dateOf(at).getTime() - dateOf(startedAt).getTime()) / 1000), people, notes: state.notes[id]?.text.trim() ?? '' } })
    if (state.notes[id]) rows.drop('notes', id)
  })
}
