// The settings, run over real messages: what would have reached you, when, and why.
import { dayAt, momentOf, timeOf, weekdayOf } from '../time'
import type { Id, Level, Message, Moment, Rules, State } from '../types'
import { addresses, byTime, isMine } from './places'
import { hasWord } from './text'

export interface Told {
  message: Message
  /** It is held until your hours begin; undefined: at once. */
  until: Moment | undefined
  why: 'every' | 'addressed' | 'word' | 'person'
  /** The one of your words it was told for. */
  word?: string
}

/** Whether this message reaches you under these rules. A person let through passes the hours and "nothing" with what they address to you. */
export function tellOf(state: State, message: Message, rules: Rules): Told | undefined {
  if (message.from === state.me || message.deletedAt !== undefined || !isMine(state, message.in)) return undefined
  const toMe = addresses(state, message)
  if (toMe && rules.through.includes(message.from)) return { message, until: undefined, why: 'person' }
  const level: Level = rules.levels[message.in] ?? rules.about
  const until = inHours(message.at, rules) ? undefined : beginsAfter(message.at, rules)
  if (level === 'all') return { message, until, why: 'every' }
  if (level === 'none') return undefined
  if (toMe) return { message, until, why: 'addressed' }
  const word = rules.words.find((each) => hasWord(message.text, each))
  return word === undefined ? undefined : { message, until, why: 'word', word }
}

type Hours = Pick<Rules, 'hours' | 'days'>
export function inHours(moment: Moment, { hours: [from, to], days }: Hours): boolean {
  const time = timeOf(moment)
  return days.includes(weekdayOf(moment)) && time >= from && time < to
}
/** When your hours begin next: what is held comes then. */
export function beginsAfter(moment: Moment, { hours: [from], days }: Hours): Moment | undefined {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((ahead) => dayAt(moment, ahead, from)).find((begin) => begin > moment && days.includes(weekdayOf(begin)))
}

/** Everything written since you were last here in your conversations of this workspace. */
export function sinceLastVisit(state: State): Message[] {
  return Object.values(state.messages).filter((message) => message.at > state.lastVisit && message.from !== state.me && message.deletedAt === undefined && state.conversations[message.in]?.workspace === state.workspace && isMine(state, message.in)).sort(byTime)
}

export interface Preview {
  /** All that was written. */
  all: number
  now: Told[]
  held: Told[]
  /** What would not have told you, by conversation, the one with the most first. */
  quiet: { id: Id; messages: number }[]
}
/** The messages since your last visit under these rules, in the order they came. */
export function preview(state: State, rules: Rules): Preview {
  const messages = sinceLastVisit(state)
  const told = messages.flatMap((message) => tellOf(state, message, rules) ?? [])
  const heard = new Set(told.map(({ message }) => message.id))
  const quiet = new Map<Id, number>()
  for (const message of messages) if (!heard.has(message.id)) quiet.set(message.in, (quiet.get(message.in) ?? 0) + 1)
  return {
    all: messages.length,
    now: told.filter(({ until }) => until === undefined),
    held: told.filter(({ until }) => until !== undefined),
    quiet: [...quiet].map(([id, count]) => ({ id, messages: count })).sort((one, other) => other.messages - one.messages),
  }
}
/** How many of them would have told you if this were the general rule. */
export function toldWith(state: State, rules: Rules, about: Level): number {
  const { now, held } = preview(state, { ...rules, about })
  return now.length + held.length
}

/** Whether notifications rest right now. */
export const isPaused = (rules: Rules, now: Date): boolean => rules.pausedUntil !== undefined && rules.pausedUntil > momentOf(now)
