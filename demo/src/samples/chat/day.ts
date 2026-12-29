// The day outside: who comes to work when, and what is written without the visitor. The colleagues'
// answers to what the visitor does are in script.ts.
import { useSample } from '../sample'
import { receive } from './commands/receive'
import { openAt } from './derive/decisions'
import { state, type Inverse } from './state'
import { dateOf, on } from './time'
import type { Id, Moment } from './types'

/** Their hours begin, or what kept them is over: then they are at the keyboard, and what they said about being away goes. */
const arrivals: readonly { who: Id; at: Moment; status?: string }[] = [
  { who: 'matteo', at: on(19, '09:00'), status: 'Works from Porto' },
  { who: 'wiebke', at: on(19, '09:00') },
  { who: 'tobias', at: on(19, '10:00') },
  { who: 'amira', at: on(19, '11:00') },
]
/** When somebody who is away is back, in milliseconds. */
export function arrivalOf(person: Id): number | undefined {
  const at = arrivals.find(({ who }) => who === person)?.at
  return at === undefined ? undefined : dateOf(at).getTime()
}

/** Two quiet messages, so that news can be seen arriving. */
const news: readonly { after: number; in: Id; from: Id; text: string }[] = [
  { after: 40, in: 'workshop', from: 'tobias', text: 'The fault is a worn belt. He has one in the van.' },
  { after: 95, in: 'deliveries', from: 'luc', text: 'The caterer makes room at nine already. Van 1 is next.' },
]

/** The cutting table is held until then. Whoever has not said yes by that time cannot say it any more. */
const slot = { place: { conversation: 'harbour-museum', thread: 'm7' }, until: on(19, '10:00'), text: 'Ten o\'clock, Brenholm has given the slot away. The next one is on Friday. I ask for standard and tell the museum that showcase 7 opens later.' } as const

/** `busy`: the visitor writes there or is being shown around, so what would come waits a little. */
export function startTheDay(busy: (conversation: Id) => boolean): Inverse {
  const { clock } = useSample()
  const plans = new Set<Inverse>()
  const after = (milliseconds: number, run: () => void): void => {
    const cancel = clock.after(milliseconds, () => { plans.delete(cancel); run() })
    plans.add(cancel)
  }
  for (const { after: seconds, in: conversation, from, text } of news) {
    const say = (): void => (busy(conversation) ? after(15_000, say) : void receive({ in: conversation, from, text }))
    after(seconds * 1000, say)
  }
  for (const { who, at, status } of arrivals) {
    after(Math.max(0, dateOf(at).getTime() - clock.now()), () => {
      const { status: _, ...person } = state.people[who]!
      state.people[who] = { ...person, presence: 'online', ...(status === undefined ? {} : { status }) }
    })
  }
  after(dateOf(slot.until).getTime() - clock.now(), () => {
    const asked = openAt(state, slot.place)
    if (asked === undefined) return
    state.messages[asked.id] = { ...asked, decision: { ...asked.decision, status: 'expired' } }
    receive({ in: slot.place.conversation, thread: slot.place.thread, from: 'petra', text: slot.text })
  })
  return () => { for (const cancel of plans) cancel() }
}
