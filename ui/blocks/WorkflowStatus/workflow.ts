// WorkflowStatus's data: the states of a record in their order, and what may happen to it next.
import type { MutationTarget } from '@/api/runtime'
import type { Step } from '../../Steps/steps'

export type Tone = 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger'

export interface WorkflowState {
  key: string
  label: string
  /** What the state says while it is current; accent by default. */
  tone?: Tone | undefined
  /** A way out, no step after the others (cancelled, on hold): it stands on the track only while it is current. */
  exit?: boolean | undefined
}

export interface WorkflowTransition {
  /** The state it moves to. */
  to: string
  /** On the Button: the act, "Mark as paid". */
  label: string
  /** Any parameters and body: each transition is typed by its own descriptor. Without a call somebody else does it. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  call?: MutationTarget<any, any, unknown> | undefined
  params?: object | undefined
  /** The body of the call; as a function it gets what was written into `reason`. */
  body?: unknown
  /** Who does it, when the reader may not: "Accounting". */
  who?: string | undefined
  /** Why it is not possible now: "The invoice has no number yet." */
  why?: string | undefined
  /** It cannot be taken back, or it ends the way: it stands apart, and always asks, in red, unless it has an `undo`. */
  danger?: boolean | undefined
  /** Asks first: what follows from it, in a sentence. */
  confirm?: string | undefined
  /** The question the dialog asks; without it the label with a question mark. */
  title?: string | undefined
  /** The harmless answer: "Keep the order". */
  keep?: string | undefined
  /** Asks why, in a field of the dialog. */
  reason?: { label: string; required?: boolean | undefined } | undefined
  /** Takes it back, with what `call` answered: then it is offered for ten seconds, and with the keys for undo. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  undo?: ((answer: any) => unknown) | undefined
  /** What the offer to undo says: "SO-10418 is paid". */
  done?: string | undefined
}

export interface WorkflowEntry {
  state: string
  /** ISO time the state was entered. */
  at: string
  by?: string | undefined
  /** What was said about it: why it was sent back. */
  text?: string | undefined
}

/** Nobody here can do it now. */
export const blocked = (transition: WorkflowTransition): boolean => transition.call === undefined || transition.why !== undefined

/** Whether a question comes before it. What cannot be taken back never runs on one press, nor what has an `undo` that nobody would offer. */
export const asks = ({ confirm, reason, danger, undo }: WorkflowTransition, undoable: boolean): boolean => confirm !== undefined || reason !== undefined || (danger === true && !(undo && undoable))

/** Whether this transition is still offered for the same record: its call has the same `params`. One that is gone says nothing about that. */
export function isSame(transition: WorkflowTransition, offered: readonly WorkflowTransition[]): boolean {
  const now = offered.find(({ to }) => to === transition.to)
  return now === undefined || JSON.stringify(now.params) === JSON.stringify(transition.params)
}

/** The last entry of the history when it went back to an earlier state: that is said, or it looks like a new record. */
export function sentBack(states: readonly WorkflowState[], history: readonly WorkflowEntry[] = []): WorkflowEntry | undefined {
  const [before, now] = history.slice(-2)
  const at = (entry: WorkflowEntry | undefined): number => states.findIndex(({ key, exit }) => key === entry?.state && !exit)
  return now && at(now) >= 0 && at(now) < at(before) ? now : undefined
}

/**
 * The states as steps, in their order. What is before the current one is done; with a history, a state
 * the record never had was skipped. A way out stands on the track only once it was taken: the track then
 * ends with it, after what the record had passed. So does a state nobody listed: under its own key, never as
 * the first one.
 */
export function trackOf(states: readonly WorkflowState[], current: string, history: readonly WorkflowEntry[] = []): Step[] {
  const passed = new Set(history.map(({ state }) => state))
  const here = states.find(({ key }) => key === current) ?? (current === '' ? undefined : { key: current, label: current, exit: true, tone: 'neutral' as const })
  const tone = here?.tone === 'accent' ? undefined : here?.tone
  const way = states.filter(({ exit }) => !exit)
  if (here?.exit) return [...way.filter(({ key }) => passed.has(key)).map(({ key, label }): Step => ({ key, label, state: 'done' })), { key: here.key, label: here.label, state: 'current', tone }]
  const at = way.findIndex(({ key }) => key === current)
  return way.map(({ key, label }, index): Step => {
    if (index === at) return { key, label, state: 'current', tone }
    if (index > at) return { key, label, state: 'upcoming' }
    return { key, label, state: passed.size === 0 || passed.has(key) ? 'done' : 'skipped' }
  })
}
