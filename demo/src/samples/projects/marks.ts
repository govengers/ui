// One sign per state, the same everywhere: icon, tone, word. The icon tells it without colour, the
// tone only repeats it: amber for what somebody should look at, red for what is wrong, blue for what
// runs, green for what is done. The normal case has no tone.
import type { IconName } from '../../../../ui/Icon/icons'
import type { Health, Priority, Status } from './model'
import type { RequestKind } from './rules/today'

export type Tone = 'plain' | 'quiet' | 'info' | 'success' | 'warning' | 'danger'
export interface Mark { icon: IconName; tone: Tone; /** The key of its word in messages. */ word: string }

/** What a phase on the timeline is: `booked` with somebody outside, `conflict` when it begins before it may. */
export type PhaseState = 'done' | 'running' | 'planned' | 'booked' | 'conflict'

const mark = (icon: IconName, tone: Tone, word: string): Mark => ({ icon, tone, word: `projects.marks.${word}` })

export const marks = {
  status: {
    triage: mark('inbox', 'warning', 'triage'),
    backlog: mark('circle-dashed', 'quiet', 'backlog'),
    todo: mark('circle', 'quiet', 'todo'),
    doing: mark('circle-dot', 'info', 'doing'),
    review: mark('eye', 'info', 'review'),
    done: mark('circle-check', 'success', 'done'),
    cancelled: mark('x', 'quiet', 'cancelled'),
  } satisfies Record<Status, Mark>,
  priority: {
    urgent: mark('triangle-exclamation-point', 'danger', 'urgent'),
    high: mark('signal-high', 'plain', 'high'),
    medium: mark('signal-medium', 'quiet', 'medium'),
    low: mark('signal-low', 'quiet', 'low'),
    none: mark('minus', 'quiet', 'none'),
  } satisfies Record<Priority, Mark>,
  health: {
    onTrack: mark('circle-check', 'success', 'onTrack'),
    atRisk: mark('triangle-exclamation-point', 'warning', 'atRisk'),
    offTrack: mark('circle-exclamation-point', 'danger', 'offTrack'),
  } satisfies Record<Health, Mark>,
  phase: {
    done: mark('check', 'quiet', 'phaseDone'),
    running: mark('play', 'info', 'phaseRunning'),
    planned: mark('circle', 'plain', 'phasePlanned'),
    booked: mark('lock', 'plain', 'phaseBooked'),
    conflict: mark('circle-exclamation-point', 'danger', 'phaseConflict'),
  } satisfies Record<PhaseState, Mark>,
  request: {
    review: mark('eye', 'plain', 'requestReview'),
    dates: mark('calendar', 'plain', 'requestDates'),
    report: mark('inbox', 'plain', 'requestReport'),
    question: mark('circle-question-mark', 'plain', 'requestQuestion'),
  } satisfies Record<RequestKind, Mark>,
  /** An issue that waits for another one. */
  blocked: { blocked: mark('ban', 'warning', 'blocked') },
}
export type MarkKind = keyof typeof marks
