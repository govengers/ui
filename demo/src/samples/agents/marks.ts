// One sign, one tone and one word for every state, everywhere: a list, a head, a bar, a trace. The word is
// a message (agents.state.*); the tone is a token group of ui/tokens.css, never the only sign.
import type { IconName } from '../../../../ui/Icon/icons'
import type { Body, RequestState, RunState, Step } from './model'
import type { Change } from './rules/tests'

export type Tone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral'
export interface Mark { icon: IconName; tone: Tone; word: string }

export const runMarks: Record<RunState, Mark> = {
  yours: { icon: 'hand', tone: 'accent', word: 'agents.state.yours' },
  stuck: { icon: 'triangle-exclamation-point', tone: 'warning', word: 'agents.state.stuck' },
  working: { icon: 'circle-dot', tone: 'info', word: 'agents.state.working' },
  waiting: { icon: 'clock', tone: 'neutral', word: 'agents.state.waiting' },
  done: { icon: 'check', tone: 'success', word: 'agents.state.done' },
  failed: { icon: 'circle-exclamation-point', tone: 'danger', word: 'agents.state.failed' },
  stopped: { icon: 'circle-stop', tone: 'neutral', word: 'agents.state.stopped' },
  declined: { icon: 'ban', tone: 'neutral', word: 'agents.state.declined' },
}
export const requestMarks: Record<RequestState, Mark> = {
  pending: runMarks.yours,
  approved: { icon: 'check', tone: 'success', word: 'agents.state.approved' },
  answered: { icon: 'reply', tone: 'success', word: 'agents.state.answered' },
  declined: runMarks.declined,
}
export const stepMarks: Record<Step['state'], Mark> = { running: runMarks.working, done: runMarks.done, failed: runMarks.failed, stopped: runMarks.stopped }
/** What a request is about. */
export const kindIcons: Record<Body['kind'], IconName> = {
  payments: 'receipt-text', difference: 'file-diff', account: 'landmark', question: 'circle-question-mark', review: 'git-merge', scan: 'file', restart: 'refresh-cw', send: 'send',
}
/** A case of a test against the live version; the shapes differ, so it reads without colour. */
export const changeMarks: Record<Change, Mark> = {
  same: { icon: 'check', tone: 'neutral', word: 'agents.change.same' },
  better: { icon: 'arrow-up', tone: 'success', word: 'agents.change.better' },
  worse: { icon: 'arrow-down', tone: 'danger', word: 'agents.change.worse' },
  wrong: { icon: 'x', tone: 'warning', word: 'agents.change.wrong' },
  open: { icon: 'minus', tone: 'neutral', word: 'agents.change.open' },
  missed: { icon: 'minus', tone: 'neutral', word: 'agents.change.missed' },
}
