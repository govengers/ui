// A talk in a conversation. One runs at a time, and it goes on whatever is on the screen. No sound,
// camera or screen is used.
import { change, state, type Inverse } from '../state'
import { isChannel } from '../derive/places'
import { showing } from '../derive/talks'
import { isOffline, mayChange, Refused } from '../server'
import { callOff, colleaguesHear } from '../script'
import { dateOf, momentOf } from '../time'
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

/** Calls: in a channel you wait there, somebody you call directly has to answer. `instead` leaves the one that runs, once nothing stands in the way of this one. */
export function startHuddle({ conversation, instead = false }: { conversation: Id; instead?: boolean }): Inverse {
  mayReach()
  if (instead && huddle() !== undefined) leaveHuddle()
  const before = huddle()
  if (before !== undefined && before.state !== 'unanswered') throw new Refused('talking')
  const room = isChannel(state.conversations[conversation])
  const back = change((rows) => {
    // A call that nobody took is over.
    if (before !== undefined) rows.drop('huddles', before.id)
    rows.put('huddles', { id: conversation, state: room ? 'running' : 'calling', people: [state.me], muted: false, ...(room ? { startedAt: now() } : {}) })
  })
  colleaguesHear(conversation, 'called')
  return () => { callOff(conversation); back() }
}
export function muteHuddle({ muted }: { muted: boolean }): Inverse {
  return change((rows) => rows.patch('huddles', running().id, { muted }))
}
/** While the line is cut nobody hears of it: it is not done, instead of standing there as if it were. */
function mayReach(): void {
  mayChange()
  if (isOffline()) throw new Refused('offline')
}
/** Calls somebody into the talk that runs; whether they come is up to them. */
export function inviteToHuddle({ person }: { person: Id }): Inverse {
  mayReach()
  const { id, people, invited = [], missed = [] } = running()
  if (people.includes(person)) return () => undefined
  const back = change((rows) => rows.patch('huddles', id, { invited: [...new Set([...invited, person])], missed: missed.filter((each) => each !== person) }))
  colleaguesHear(id, 'invited')
  return back
}
/** Shows a file to everybody in the talk; `null` ends it. */
export function shareInHuddle({ file }: { file: Id | null }): Inverse {
  mayReach()
  const talk = running()
  return change((rows) => (file === null ? rows.patch('huddles', talk.id, { file: undefined, fileBy: undefined }) : rows.put('huddles', showing(talk, file, state.me))))
}
/** The line is cut, or is there again: the time in between is not part of the talk, and nobody picks up in it. */
export function holdHuddle({ lost }: { lost: boolean }): Inverse {
  const talk = huddle()
  if (talk === undefined || talk.state === 'unanswered' || (talk.lostAt !== undefined) === lost) return () => undefined
  const { id, startedAt, lostAt } = talk
  if (lost) return change((rows) => rows.patch('huddles', id, { lostAt: now() }))
  const gap = lostAt === undefined ? 0 : dateOf(now()).getTime() - dateOf(lostAt).getTime()
  // While it still rang there was no clock that stood.
  return change((rows) => rows.patch('huddles', id, { lostAt: undefined, ...(startedAt === undefined ? {} : { startedAt: momentOf(dateOf(startedAt).getTime() + gap) }) }))
}
/** Notes are taken while a talk runs. They belong to its conversation and go into it with the end of the talk. */
export function saveHuddleNotes({ conversation, text }: { conversation: Id; text: string }): Inverse {
  return change((rows) => rows.put('notes', { id: conversation, text }))
}
/** Ends it for two, leaves it for more. The conversation keeps how long it was, who was there and the notes; without a line it gets them when that is back. */
export function leaveHuddle(): Inverse {
  const { id, startedAt, people, lostAt, files } = running()
  callOff(id)
  return change((rows) => {
    rows.drop('huddles', id)
    const notes = state.notes[id]?.text.trim() ?? ''
    if (state.notes[id]) rows.drop('notes', id)
    if (startedAt === undefined || people.length < 2) {
      // Nobody came: what was noted waits in the field of the conversation, and does not go out with a later talk.
      const draft = state.drafts[id]
      if (notes !== '') rows.put('drafts', { id, text: [notes, draft?.text ?? ''].filter((each) => each.trim() !== '').join('\n\n'), files: draft?.files ?? [] })
      return
    }
    const at = now()
    rows.put('messages', { id: newId(), in: id, from: state.me, at, text: '', call: { seconds: Math.round((dateOf(lostAt ?? at).getTime() - dateOf(startedAt).getTime()) / 1000), people, notes, ...(files === undefined ? {} : { files }) }, ...(isOffline() ? { state: 'waiting' as const } : {}) })
  })
}
