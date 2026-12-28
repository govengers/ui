// What the colleagues do when the visitor has done something: fixed, never random, so that the story
// and the tests see the same page. Whoever is not named here does not answer. Silence is normal.
import { useSample } from '../sample'
import { state, type Inverse } from './state'
import { receive } from './commands/receive'
import { mentioned } from './derive/text'
import { momentOf } from './time'
import type { Decision, Id, Message, Place } from './types'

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
export function colleaguesHear(cause: Id, what: 'sent' | 'decided' | 'called'): void {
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
  if (what === 'called') after(2, () => answerCall(cause))
  else if (message !== undefined && what === 'sent') afterMessage(message, after, writes)
  else if (message?.decision !== undefined) afterDecision(message, message.decision, writes)
}

type After = (seconds: number, run: () => void) => void
/** Types after `typing` seconds and has written after `at`. */
type Writes = (from: Id, place: Place, typing: number, at: number, text: string, then?: () => void) => void

function afterDecision(message: Message, { status, outcome }: Decision, writes: Writes): void {
  if (message.id !== 'r8') return
  const place: Place = { conversation: message.in, thread: message.thread }
  if (status === 'declined') return writes('petra', place, 3, 6, 'Understood. I ask for standard and tell the museum that showcase 7 opens later. All right?')
  writes('petra', place, 3, 6, 'Ordered. Confirmation 20871, tomorrow 14:00 at ramp 2.', () => {
    const thread = state.threads[message.thread!]
    if (thread?.outcome?.message !== message.id || outcome === undefined) return
    const { status: _, ...told } = thread.outcome
    state.threads[thread.id] = { ...thread, outcome: { ...told, text: outcome } }
  })
}

function afterMessage(message: Message, after: After, writes: Writes): void {
  const { decision, text } = message
  const place: Place = { conversation: message.in, ...(message.thread === undefined ? {} : { thread: message.thread }) }
  if (decision !== undefined) return after(5, () => answerDecision(message.id))

  const height = /\b1[,.]?([01])50\b/.exec(text)?.[1]
  if (message.thread === 'p1' && height !== undefined) return writes('kofi', place, 2, 4, `1,${height}50 it is. 7 to 14 are cut by 11:00.`)

  if (message.in === 'seun') {
    if (!Object.values(state.messages).some(({ id, in: at, from }) => at === 'seun' && from === 'seun' && id.startsWith('x'))) return writes('seun', place, 2, 5, 'Good. Thursday 16:00 then, I tell them.')
    return after(3, () => react(message.id, 'seun', 'agree'))
  }
  // Whoever is named and at the keyboard says that it is seen.
  for (const id of mentioned(text, Object.values(state.people))) if (state.people[id]?.presence === 'online' && id !== state.me) after(3, () => react(message.id, id, 'onIt'))
}

const five = 500_000 // cents
function answerDecision(id: Id): void {
  const message = state.messages[id]
  if (message?.decision?.status !== 'open') return
  const large = message.decision.of === 'hanne' && message.decision.title.includes('?') && (message.decision.amount ?? 0) > five
  const decision: Decision = { ...message.decision, status: large ? 'declined' : 'approved', decidedAt: momentOf(Date.now()), ...(large ? { note: 'Not before the year-end close. Ask me again on Friday.' } : {}) }
  state.messages[id] = { ...message, decision }
}

function react(id: Id, by: Id, mark: 'agree' | 'onIt'): void {
  const message = state.messages[id]
  if (message === undefined || message.deletedAt !== undefined) return
  const others = (message.reactions ?? []).filter((reaction) => reaction.mark !== mark)
  const there = message.reactions?.find((reaction) => reaction.mark === mark)
  if (there?.by.includes(by)) return
  state.messages[id] = { ...message, reactions: [...others, { mark, by: [...(there?.by ?? []), by] }] }
}

function answerCall(id: Id): void {
  const call = state.huddles[id]
  const conversation = state.conversations[id]
  if (call?.state !== 'calling' || conversation?.kind !== 'direct') return
  const there = conversation.people.filter((person) => state.people[person]?.presence === 'online')
  state.huddles[id] = there.length === 0 ? { ...call, state: 'unanswered' } : { ...call, state: 'running', startedAt: momentOf(Date.now()), people: [state.me, ...there] }
}

/** Two quiet messages come by themselves, so that news can be seen arriving; while the visitor writes there (`busy`) they wait. */
export function startTheDay(busy: (conversation: Id) => boolean): Inverse {
  const cancels: Inverse[] = []
  const say = (seconds: number, conversation: Id, from: Id, text: string): void => {
    cancels.push(useSample().clock.after(seconds * 1000, () => (busy(conversation) ? say(15, conversation, from, text) : void receive({ in: conversation, from, text }))))
  }
  say(40, 'workshop', 'tobias', 'The fault is a worn belt. He has one in the van.')
  say(95, 'deliveries', 'luc', 'The caterer makes room at nine already. Van 1 is next.')
  return () => { for (const cancel of cancels) cancel() }
}
