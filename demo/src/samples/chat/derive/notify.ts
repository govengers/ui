// The settings, run over real messages: what would have reached you, when, and why.
import { momentOf, timeOf, weekdayOf } from '../time'
import type { Level, Message, Moment, Rules, State } from '../types'
import { addresses, byTime, isMine } from './places'
import { hasWord } from './text'

export interface Told {
  message: Message
  /** At once, or held until your hours begin. */
  held: boolean
  why: 'every' | 'addressed' | 'word' | 'person'
}

/** Whether this message reaches you under these rules. A person let through passes the hours and "nothing" with what they address to you. */
export function tellOf(state: State, message: Message, rules: Rules): Told | undefined {
  if (message.from === state.me || message.deletedAt !== undefined || !isMine(state, message.in)) return undefined
  const toMe = addresses(state, message)
  if (toMe && rules.through.includes(message.from)) return { message, held: false, why: 'person' }
  const level: Level = rules.levels[message.in] ?? rules.about
  const held = !inHours(message.at, rules)
  if (level === 'all') return { message, held, why: 'every' }
  if (level === 'none') return undefined
  if (toMe) return { message, held, why: 'addressed' }
  return rules.words.some((word) => hasWord(message.text, word)) ? { message, held, why: 'word' } : undefined
}

export function inHours(moment: Moment, { hours: [from, to], days }: Pick<Rules, 'hours' | 'days'>): boolean {
  const time = timeOf(moment)
  return days.includes(weekdayOf(moment)) && time >= from && time < to
}

/** Everything written since you were last here in your conversations of this workspace. */
export function sinceLastVisit(state: State): Message[] {
  return Object.values(state.messages).filter((message) => message.at > state.lastVisit && message.from !== state.me && message.deletedAt === undefined && state.conversations[message.in]?.workspace === state.workspace && isMine(state, message.in)).sort(byTime)
}

export interface Preview { all: number; now: Told[]; held: Told[] }
/** This morning's messages under these rules, in the order they came. */
export function preview(state: State, rules: Rules): Preview {
  const messages = sinceLastVisit(state)
  const told = messages.flatMap((message) => tellOf(state, message, rules) ?? [])
  return { all: messages.length, now: told.filter(({ held }) => !held), held: told.filter(({ held }) => held) }
}

/** Whether notifications rest right now. */
export const isPaused = (rules: Rules, now: Date): boolean => rules.pausedUntil !== undefined && rules.pausedUntil > momentOf(now)
