// What the colleagues do when the visitor has done something: fixed, never random, so that the story
// and the tests see the same page. Whoever is not named here does not answer. Silence is normal.
// What happens without the visitor (who comes when, news from outside) is in day.ts.
import { useSample } from '../sample'
import { isOffline } from './server'
import { state, type Inverse } from './state'
import { isNew, receive, told } from './commands/receive'
import { order, slowOrder } from './data/harbour'
import { arrivalOf } from './day'
import { validOf } from './derive/files'
import { showing } from './derive/talks'
import { leftAfter } from './derive/decisions'
import { mentioned } from './derive/text'
import { messagesAt, threadOf } from './derive/places'
import { momentOf, timeOf } from './time'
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
  const writes: Writes = (from, place, typing, at, text, then, decision) => {
    const key = place.thread ?? place.conversation
    const stop = (): void => {
      const rest = (state.typing[key] ?? []).filter((id) => id !== from)
      if (rest.length > 0) state.typing[key] = rest
      else delete state.typing[key]
    }
    after(typing, () => { state.typing[key] = [...(state.typing[key] ?? []), from] })
    after(at, () => {
      stop()
      const { id } = receive({ in: place.conversation, ...(place.thread === undefined ? {} : { thread: place.thread }), from, text, ...(decision === undefined ? {} : { decision }) })
      then?.(id)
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
type Writes = (from: Id, place: Place, typing: number, at: number, text: string, then?: (message: Id) => void, decision?: Decision) => void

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
  Object.values(state.messages).filter(({ id, from, thread, in: at }) => isNew({ id }) && from === person && (thread ?? at) === place).at(-1)

// ---- what they do ----

/** The pane: the express order, and what is left once it is declined, its time is over or it costs more by then. */
function afterDecision(message: Message, decision: Decision, writes: Writes): void {
  if (message.from !== 'petra' || message.thread !== 'm7') return
  const place: Place = { conversation: message.in, thread: message.thread }
  const { status, until, outcome } = decision
  const express = decision.title === order.title
  if (status === 'withdrawn' && until > momentOf(Date.now())) return writes('petra', place, 2, 5, `Brenholm wants 1,910.00 now, the laminate went up this morning. They still hold the slot until ${timeOf(until)}. Is that all right?`, undefined, { ...decision, amount: 191_000, status: 'open' })
  if (status === 'expired' || status === 'withdrawn') return express ? writes('petra', place, 2, 5, `It is past ${timeOf(until)}, Brenholm has given the slot away. The next one is on Friday, so standard is what is left. Shall I order it?`, undefined, slowOrder) : writes('petra', place, 2, 5, `It is past ${timeOf(until)} and nothing is ordered. Write here when you have decided, then I ask Brenholm again.`)
  if (status === 'declined') return express ? writes('petra', place, 3, 6, 'Understood. Then standard is what is left, after the opening. Shall I order it?', undefined, slowOrder) : writes('petra', place, 3, 6, 'Understood. I ask two other glaziers and write here what they say.')
  writes('petra', place, 3, 6, express ? 'Ordered. Confirmation 20871, tomorrow 14:00 at ramp 2.' : 'Ordered. Confirmation 20874, Tuesday at ramp 2. I tell the museum that showcase 7 opens later.', (confirmed) => {
    const thread = state.threads[message.thread!]
    if (thread?.outcome?.message !== message.id || outcome === undefined) return
    // From a yes to what was done with it: whoever looks that up finds the confirmation.
    state.threads[thread.id] = { ...thread, outcome: { message: confirmed, text: outcome, by: message.from, at: momentOf(Date.now()), decision: message.id } }
  })
}

/** "No problem" is a yes. */
const refuses = /\b(?:no|nein|not|nicht|cannot|can['’]t|won['’]t|kein\w*)\b(?! problem)/i
const agrees = /\b(?:yes|yeah|ok|okay|fine|good|sure|works?|agreed|perfect|problem|go ahead|call|ja|gut|passt|gern|klar|einverstanden)\b/i
/** The tour, its day and its hour. */
const tour = /\b(?:tour|press|presse\w*|thursday|donnerstag|16)\b/i
const calls = /\b(?:call|ring|phone|huddle|ruf\w*|anruf\w*)\b/i
const photo = /\b(?:photos?|pictures?|fotos?|bild(?:er)?)\b/i
/** The hours somebody names, as the clock shows them: "15:00", "3 pm", "15 Uhr", "at 3 o'clock". */
const hoursIn = (text: string): string[] => [...text.matchAll(/\b(\d{1,2})(?::(\d{2})\b|\s*(pm|am|uhr|o['’]clock)\b)/gi)].map(([, hour, minutes, half]) => `${String(Number(hour) + (half?.toLowerCase() === 'pm' && Number(hour) < 12 ? 12 : 0)).padStart(2, '0')}:${minutes ?? '00'}`)
/** What the museum has asked for. */
const pressHour = '16:00'
const andThursday = 'All right. And Thursday, 16:00 for the press: is that possible?'
/** He asked for two things: five minutes, and the new time. A plain yes is one for the minutes; the museum is told only what was said about the tour. Without an answer he nods. */
function answerOfSeun(text: string, said: string | undefined): string | undefined {
  if (text.includes('?')) return undefined
  const [yes, no] = [agrees.test(text), refuses.test(text)]
  const about = tour.test(text) || said === andThursday
  const hours = hoursIn(text)
  const other = hours.find((hour) => hour !== pressHour)
  // Another hour than the museum's is no yes to theirs.
  if (about && other !== undefined) return no && hours.includes(pressHour) ? `Which one do I tell them, ${hours.join(' or ')}?` : hours.includes(pressHour) ? 'Good. Thursday 16:00 then, I tell them.' : `They asked for ${pressHour}. I ask them whether ${other} works, too.`
  if (!about && other !== undefined && !calls.test(text)) return 'Is that for the call, or for the press on Thursday?'
  const answer = about ? (no ? 'Understood. I ask them for another time.' : yes ? 'Good. Thursday 16:00 then, I tell them.' : undefined)
    : said !== undefined || photo.test(text) ? undefined : no ? andThursday : yes ? 'Good, call me. I have the plan in my hand.' : undefined
  return answer === said ? undefined : answer
}

function afterMessage(message: Message, after: After, writes: Writes): void {
  const { decision, text } = message
  const place: Place = { conversation: message.in, ...(message.thread === undefined ? {} : { thread: message.thread }) }
  const nods = (person: Id, mark: Mark = 'agree', wait = 0): void => after(wait + 3, () => react(message.id, person, mark))

  // What a talk leaves behind was said already.
  if (message.call !== undefined) return

  if (decision !== undefined) {
    const wait = reads(decision.of, message.in) ? comesIn(decision.of, 'online', 'busy') : undefined
    return wait === undefined ? undefined : after(wait + 5, () => answerDecision(message.id))
  }

  // "1,050", "1050 mm", "1 050", "1.050", "1050mm".
  const heights = [...new Set([...text.matchAll(/\b1[,.\s]?([01])50(?!\d)/g)].map(([, tens]) => tens))]
  const [height] = heights
  // Two of them, or another one than he asked about: he does not cut before he knows.
  if (message.thread === 'p1' && (heights.length > 1 || (height === undefined && /\d\s*mm\b/i.test(text) && !wroteToday('kofi', 'p1')?.text.startsWith('1,')))) return writes('kofi', place, 2, 4, 'Which one do I cut, 1,050 or 1,150?')
  if (message.thread === 'p1' && height !== undefined) {
    if (wroteToday('kofi', 'p1')?.text.startsWith(`1,${height}50`)) return nods('kofi')
    return writes('kofi', place, 2, 4, `1,${height}50 it is. 7 to 14 are cut by 11:00.`)
  }
  // Petra has heard the no, or waits for whatever is decided now.
  if (message.thread === 'm7' && ['declined', 'expired'].includes(messagesAt(state, place).filter(({ decision: asked }) => asked !== undefined).at(-1)?.decision?.status ?? '') && wroteToday('petra', 'm7')) return nods('petra')

  if (message.in === 'seun') {
    const answer = answerOfSeun(text, wroteToday('seun', 'seun')?.text)
    if (answer === undefined) return nods('seun', text.includes('?') ? 'onIt' : 'agree')
    // Whoever corrects themselves before he has written is answered once, to what they said last.
    for (const { id, from, in: at, decision: question } of Object.values(state.messages)) if (id !== message.id && from === state.me && at === 'seun' && question === undefined) callOff(id)
    return writes('seun', place, 2, 5, answer)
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
  // Whoever comes too late has nothing to answer any more.
  if (message?.decision?.status !== 'open' || message.decision.until <= momentOf(Date.now())) return
  const { of, title, amount = 0 } = message.decision
  const left = leftAfter(state, message.decision)
  const no = of === 'hanne' && title.includes('?') && amount > large
  const status = no ? 'declined' : 'approved'
  const at = momentOf(Date.now())
  state.messages[id] = { ...message, decision: { ...message.decision, status, decidedAt: at, ...(no || left === undefined ? {} : { left }), ...(no ? { note: 'Not before the year-end close. Ask me again on Friday.' } : {}) } }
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

/** Nobody picks up and nobody shows anything while the line is cut: it happens when it is back. */
const whenConnected = (after: After, seconds: number, run: () => void): void => after(seconds, () => (isOffline() ? whenConnected(after, 1, run) : run()))

/** Whoever is at the keyboard joins at once; a call that nobody takes rings a little longer. */
function called(id: Id, after: After): void {
  const conversation = state.conversations[id]
  if (conversation?.kind !== 'direct') return
  const there = (): Id[] => conversation.people.filter((person) => state.people[person]?.presence === 'online')
  whenConnected(after, there().length > 0 ? 2 : 5, () => {
    const call = state.huddles[id]
    if (call?.state !== 'calling') return
    state.huddles[id] = there().length === 0 ? { ...call, state: 'unanswered' } : { ...call, state: 'running', startedAt: momentOf(Date.now()), people: [state.me, ...there()] }
    // Seun stands in the gallery with the plan in his hand.
    if (id === 'seun') whenConnected(after, 14, () => {
      const talk = state.huddles[id]
      const plan = state.files['f1'] && validOf(state, state.files['f1'])
      if (talk?.state === 'running' && talk.file === undefined && plan !== undefined) state.huddles[id] = showing(talk, plan.id, 'seun')
    })
  })
}
/** The same for those who are called into a talk that runs. */
function invited(id: Id, after: After): void {
  for (const person of state.huddles[id]?.invited ?? []) {
    const comes = state.people[person]?.presence === 'online'
    whenConnected(after, comes ? 2 : 5, () => {
      const talk = state.huddles[id]
      if (!talk?.invited?.includes(person)) return
      const rest = { ...talk, invited: talk.invited.filter((each) => each !== person) }
      state.huddles[id] = comes ? { ...rest, people: [...talk.people, person] } : { ...rest, missed: [...(talk.missed ?? []), person] }
    })
  }
}
