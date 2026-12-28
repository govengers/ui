// What the colleagues do when the visitor has done something: fixed, never random, so that the story
// and the tests see the same page. Whoever is not named here does not answer. Silence is normal.
// What happens without the visitor (who comes when, news from outside) is in day.ts.
import { useSample } from '../sample'
import { state, type Inverse } from './state'
import { receive, told } from './commands/receive'
import { arrivalOf } from './day'
import { mentioned } from './derive/text'
import { threadOf } from './derive/places'
import { momentOf } from './time'
import type { Decision, Id, Mark, Message, Place, Presence } from './types'

/** What a refused answer is refused for, by the message that asks (`?show=refuse`). */
export const refusals: Readonly<Record<Id, [string, { amount: string }]>> = { r8: ['offerChanged', { amount: '1,910.00 EUR' }] }

/** What is still to come, by the message or the conversation that caused it. */
const plans = new Map<Id, Inverse[]>()
/** Nobody reacts any more to what was taken back. */
export function callOff(cause: Id): void {
  for (const cancel of plans.get(cause) ?? []) cancel()
  plans.delete(cause)
}

/** Something has happened that a colleague may care about: a message has arrived, a question was answered, somebody is called. */
export function colleaguesHear(cause: Id, what: 'sent' | 'decided' | 'called' | 'invited'): void {
  if (!plans.has(cause)) plans.set(cause, [])
  const plan = (cancel: Inverse): void => void plans.get(cause)!.push(cancel)
  const after: After = (seconds, run) => plan(useSample().clock.after(seconds * 1000, run))
  const writes: Writes = (from, place, typing, at, text, then) => {
    const key = place.thread ?? place.conversation
    const stop = (): void => {
      const rest = (state.typing[key] ?? []).filter((id) => id !== from)
      if (rest.length > 0) state.typing[key] = rest
      else delete state.typing[key]
    }
    after(typing, () => { state.typing[key] = [...(state.typing[key] ?? []), from] })
    after(at, () => {
      stop()
      receive({ in: place.conversation, ...(place.thread === undefined ? {} : { thread: place.thread }), from, text })
      then?.()
    })
    plan(stop)
  }
  const message = state.messages[cause]
  if (what === 'called') called(cause, after)
  else if (what === 'invited') invited(cause, after)
  else if (message !== undefined && what === 'sent') afterMessage(message, after, writes)
  else if (message?.decision !== undefined) afterDecision(message, message.decision, writes)
}

type After = (seconds: number, run: () => void) => void
/** Types after `typing` seconds and has written after `at`. */
type Writes = (from: Id, place: Place, typing: number, at: number, text: string, then?: () => void) => void

// ---- who is there ----

/** Nobody answers what they cannot read. */
function reads(person: Id, conversation: Id): boolean {
  const place = state.conversations[conversation]
  return place?.kind === 'direct' ? place.people.includes(person) : place?.members.includes(person) === true
}
/** Seconds until they are there: 0 now, later when they come, undefined when nobody waits for them today. */
function comesIn(person: Id, ...there: readonly Presence[]): number | undefined {
  if (there.includes(state.people[person]?.presence ?? 'offline')) return 0
  const at = arrivalOf(person)
  return at === undefined || at <= Date.now() ? undefined : (at - Date.now()) / 1000
}
/** What this person has written since the visitor came. */
const wroteToday = (person: Id, place: Id): Message | undefined =>
  Object.values(state.messages).filter(({ id, from, thread, in: at }) => id.startsWith('x') && from === person && (thread ?? at) === place).at(-1)

// ---- what they do ----

function afterDecision(message: Message, { status, outcome }: Decision, writes: Writes): void {
  if (message.id !== 'r8') return
  const place: Place = { conversation: message.in, thread: message.thread }
  if (status === 'declined') return writes('petra', place, 3, 6, 'Understood. I ask for standard and tell the museum that showcase 7 opens later. All right?')
  writes('petra', place, 3, 6, 'Ordered. Confirmation 20871, tomorrow 14:00 at ramp 2.', () => {
    const thread = state.threads[message.thread!]
    if (thread?.outcome?.message !== message.id || outcome === undefined) return
    const { status: _, ...answer } = thread.outcome
    state.threads[thread.id] = { ...thread, outcome: { ...answer, text: outcome } }
  })
}

/** "No problem" is a yes. */
const refuses = /\b(?:no|nein|not|nicht|cannot|can['’]t|won['’]t|kein\w*)\b(?! problem)/i

function afterMessage(message: Message, after: After, writes: Writes): void {
  const { decision, text } = message
  const place: Place = { conversation: message.in, ...(message.thread === undefined ? {} : { thread: message.thread }) }
  const nods = (person: Id, mark: Mark = 'agree', wait = 0): void => after(wait + 3, () => react(message.id, person, mark))

  if (decision !== undefined) {
    const wait = reads(decision.of, message.in) ? comesIn(decision.of, 'online', 'busy') : undefined
    return wait === undefined ? undefined : after(wait + 5, () => answerDecision(message.id))
  }

  const height = /\b1[,.]?([01])50\b/.exec(text)?.[1]
  if (message.thread === 'p1' && height !== undefined) {
    if (wroteToday('kofi', 'p1')?.text.startsWith(`1,${height}50`)) return nods('kofi')
    return writes('kofi', place, 2, 4, `1,${height}50 it is. 7 to 14 are cut by 11:00.`)
  }
  // Petra asked "All right?" after a no.
  if (message.thread === 'm7' && state.messages['r8']?.decision?.status === 'declined' && wroteToday('petra', 'm7')) return nods('petra')

  if (message.in === 'seun') {
    if (wroteToday('seun', 'seun')) return nods('seun')
    if (text.includes('?')) return nods('seun', 'onIt')
    return writes('seun', place, 2, 5, refuses.test(text) ? 'Understood. I ask them for another time.' : 'Good. Thursday 16:00 then, I tell them.')
  }
  // Whoever is named says that it is seen, as soon as they are at the keyboard.
  for (const id of mentioned(text, Object.values(state.people))) {
    const wait = id === state.me || !reads(id, message.in) ? undefined : comesIn(id, 'online')
    if (wait !== undefined) nods(id, 'onIt', wait)
  }
}

const large = 500_000 // cents
/** Everybody trusts Ines, Hanne up to 5,000 EUR. In a thread the answer is what it led to. */
function answerDecision(id: Id): void {
  const message = state.messages[id]
  if (message?.decision?.status !== 'open') return
  const { of, title, amount = 0 } = message.decision
  const no = of === 'hanne' && title.includes('?') && amount > large
  const status = no ? 'declined' : 'approved'
  const at = momentOf(Date.now())
  state.messages[id] = { ...message, decision: { ...message.decision, status, decidedAt: at, ...(no ? { note: 'Not before the year-end close. Ask me again on Friday.' } : {}) } }
  if (message.thread !== undefined) state.threads[message.thread] = { ...threadOf(state, message.thread), outcome: { message: id, text: title, by: of, at, status } }
  told(id, 'answered')
}

function react(id: Id, by: Id, mark: Mark): void {
  const message = state.messages[id]
  if (message === undefined || message.deletedAt !== undefined) return
  const others = (message.reactions ?? []).filter((reaction) => reaction.mark !== mark)
  const there = message.reactions?.find((reaction) => reaction.mark === mark)
  if (there?.by.includes(by)) return
  state.messages[id] = { ...message, reactions: [...others, { mark, by: [...(there?.by ?? []), by] }] }
}

/** Whoever is at the keyboard joins at once; a call that nobody takes rings a little longer. */
function called(id: Id, after: After): void {
  const conversation = state.conversations[id]
  if (conversation?.kind !== 'direct') return
  const there = (): Id[] => conversation.people.filter((person) => state.people[person]?.presence === 'online')
  after(there().length > 0 ? 2 : 5, () => {
    const call = state.huddles[id]
    if (call?.state !== 'calling') return
    state.huddles[id] = there().length === 0 ? { ...call, state: 'unanswered' } : { ...call, state: 'running', startedAt: momentOf(Date.now()), people: [state.me, ...there()] }
    // Seun stands in the gallery with the plan in his hand.
    if (id === 'seun') after(14, () => {
      const talk = state.huddles[id]
      if (talk?.state === 'running' && talk.file === undefined && talk.lostAt === undefined) state.huddles[id] = { ...talk, file: 'f1', fileBy: 'seun' }
    })
  })
}
/** The same for those who are called into a talk that runs. */
function invited(id: Id, after: After): void {
  for (const person of state.huddles[id]?.invited ?? []) {
    const comes = state.people[person]?.presence === 'online'
    after(comes ? 2 : 5, () => {
      const talk = state.huddles[id]
      if (!talk?.invited?.includes(person)) return
      const rest = { ...talk, invited: talk.invited.filter((each) => each !== person) }
      state.huddles[id] = comes ? { ...rest, people: [...talk.people, person] } : { ...rest, missed: [...(talk.missed ?? []), person] }
    })
  }
}
