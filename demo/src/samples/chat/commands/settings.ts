// What reaches you and when, and what others see of you.
import { change, state, type Inverse } from '../state'
import { mayChange, Refused } from '../server'
import type { Id, Level, Moment, Presence, Rules } from '../types'

export const rulesOf = (): Rules => state.rules[state.me]!

/** One or more of the rules; what is left out stays. */
export function setNotificationRule(rule: Partial<Pick<Rules, 'about' | 'hours' | 'days' | 'through' | 'words'>>): Inverse {
  mayChange()
  if (rule.hours !== undefined && rule.hours[0] >= rule.hours[1]) throw new Refused('hours')
  if (rule.days?.length === 0) throw new Refused('days')
  return change((rows) => rows.patch('rules', state.me, rule))
}
/** A rule for one conversation; `null` gives it back to the general one. */
export function setChannelLevel({ id, level }: { id: Id; level: Level | null }): Inverse {
  mayChange()
  const { [id]: _, ...rest } = rulesOf().levels
  // What it was before it was muted is forgotten: this is what one wants now.
  const { [id]: __, ...before } = rulesOf().before ?? {}
  return change((rows) => rows.patch('rules', state.me, { levels: level === null ? rest : { ...rest, [id]: level }, before }))
}
/** Quiet, and back to the rule it had before. */
export function muteChannel({ id, muted }: { id: Id; muted: boolean }): Inverse {
  mayChange()
  const { [id]: now, ...levels } = rulesOf().levels
  const { [id]: was, ...before } = rulesOf().before ?? {}
  const next = muted ? 'none' : was
  const kept = muted && now !== 'none' ? now : undefined
  return change((rows) => rows.patch('rules', state.me, {
    levels: next === undefined ? levels : { ...levels, [id]: next }, before: kept === undefined ? before : { ...before, [id]: kept },
  }))
}
export function pauseNotifications({ until }: { until: Moment | null }): Inverse {
  mayChange()
  return change((rows) => rows.patch('rules', state.me, { pausedUntil: until ?? undefined }))
}
export function setPresence({ presence, status }: { presence?: Presence; status?: string }): Inverse {
  mayChange()
  return change((rows) => rows.patch('people', state.me, { ...(presence === undefined ? {} : { presence }), ...(status === undefined ? {} : { status: status.trim() || undefined }) }))
}
/** The other workspace. A talk goes on. */
export function openWorkspace({ id }: { id: Id }): Inverse {
  const before = state.workspace
  if (state.workspaces[id] === undefined) throw new Refused('gone')
  state.workspace = id
  return () => { state.workspace = before }
}
