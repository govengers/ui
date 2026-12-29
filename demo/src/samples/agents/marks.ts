// One sign, one tone and one word for every state, everywhere: a list, a head, a bar, a trace. The word is
// a message (agents.state.*); the tone is a token group of ui/tokens.css, never the only sign. What waits for
// a person has the tone Lanes gives it, so that a bar of the Fleet and a row of the Desk are one thing.
import type { IconName } from '../../../../ui/Icon/icons'
import type { RequestState, Run, RunState, State, Step } from './model'
import { isPaused } from './rules/runs'
import type { Change } from './rules/tests'

export type Tone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral'
export interface Mark { icon: IconName; tone: Tone; word: string }

export const runMarks: Record<RunState, Mark> = {
  yours: { icon: 'hand', tone: 'warning', word: 'agents.state.yours' },
  stuck: { icon: 'triangle-exclamation-point', tone: 'warning', word: 'agents.state.stuck' },
  working: { icon: 'circle-dot', tone: 'info', word: 'agents.state.working' },
  waiting: { icon: 'clock', tone: 'neutral', word: 'agents.state.waiting' },
  done: { icon: 'check', tone: 'success', word: 'agents.state.done' },
  failed: { icon: 'circle-exclamation-point', tone: 'danger', word: 'agents.state.failed' },
  stopped: { icon: 'circle-stop', tone: 'neutral', word: 'agents.state.stopped' },
  declined: { icon: 'ban', tone: 'neutral', word: 'agents.state.declined' },
}
export const paused: Mark = { icon: 'pause', tone: 'warning', word: 'agents.state.paused' }
/** What a run says of itself now: while the fleet rests none of them works. */
export const markOf = (state: State, run: Run): Mark => (isPaused(state, run) ? paused : runMarks[run.state])
export const requestMarks: Record<RequestState, Mark> = {
  pending: runMarks.yours,
  approved: { icon: 'check', tone: 'success', word: 'agents.state.approved' },
  answered: { icon: 'reply', tone: 'success', word: 'agents.state.answered' },
  declined: runMarks.declined,
}
export const stepMarks: Record<Step['state'], Mark> = { running: runMarks.working, done: runMarks.done, failed: runMarks.failed, stopped: runMarks.stopped }
/** A case of a test against the live version; the shapes differ, so it reads without colour. */
export const changeMarks: Record<Change, Mark> = {
  same: { icon: 'check', tone: 'neutral', word: 'agents.change.same' },
  better: { icon: 'arrow-up', tone: 'success', word: 'agents.change.better' },
  worse: { icon: 'arrow-down', tone: 'danger', word: 'agents.change.worse' },
  wrong: { icon: 'x', tone: 'warning', word: 'agents.change.wrong' },
  open: { icon: 'minus', tone: 'neutral', word: 'ui.notKnown' },
  missed: { icon: 'minus', tone: 'neutral', word: 'agents.change.missed' },
}
