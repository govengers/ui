// The calls about the timeline and about whole cycles.
import { flag, nonEmpty, oneOf, optional, stringList, text } from '../../../fake/rules'
import { Refusal } from '../../../fake/query'
import { worldOf } from '../../../fake/world'
import { addDays } from '../days'
import { healths, type Shown, type Tables } from '../model'
import { reportCycle, weeksOf } from '../rules/cycle'
import { isOpen } from '../rules/issues'
import { comesAfter, push, type Dates, type Push } from '../rules/push'
import { note, today, type Context } from './change'
import { refuse } from './refuse'

const { call } = worldOf<Tables, Shown>()
type Id = { id: string }

/** New dates for a phase, and for every phase that has to give way. */
function reschedule(context: Context, change: Dates, alone = false): Push {
  const result = push(context.tables.phases, change, alone)
  for (const { id, start, end } of [change, ...result.moved]) context.update('phases', id, { start, end })
  return result
}
/** Is what a gate asks for true? */
export const isMet = (context: Pick<Context, 'tables'>, need: { issue?: string; phase?: string }): boolean =>
  need.issue !== undefined ? context.tables.issues.some((issue) => issue.id === need.issue && issue.status === 'done') : context.tables.phases.some((phase) => phase.id === need.phase && phase.done === true)

export const planCalls = {
  /** `alone` moves only this phase and lets the conflict stand; `rebook` is asked for a booked one. */
  movePhase: call({
    body: { start: nonEmpty, end: nonEmpty, alone: optional(flag), rebook: optional(flag) },
    run(context, { id }: Id, { start, end, alone, rebook }) {
      const phase = context.get('phases', id)
      if (end < start) throw new Refusal('invalid_request', { end: 'must not be before the start' })
      if (phase.done) refuse('phaseDone', { phase: phase.name })
      if (phase.fixed && !rebook) refuse('phaseBooked', { phase: phase.name })
      return reschedule(context, { id, start, end }, alone)
    },
  }),
  /** This phase starts after the other one from now on, or no longer does. */
  linkPhases: call({
    body: { after: nonEmpty, remove: optional(flag) },
    run(context, { id }: Id, { after, remove }) {
      const phase = context.get('phases', id)
      const other = context.get('phases', after)
      if (remove) return void context.update('phases', id, { after: phase.after.filter((each) => each !== after) })
      if (id === after || comesAfter(context.tables.phases, after, id)) refuse('phaseCircle', { phase: phase.name, other: other.name })
      if (phase.after.includes(after)) return undefined
      context.update('phases', id, { after: [...phase.after, after] })
      return reschedule(context, other)
    },
  }),
  /** The answer to a change of dates somebody asked for; a no comes with a word. */
  decideProposal: call({
    body: { accept: flag, word: optional(text) },
    run(context, { id }: Id, { accept, word = '' }) {
      const proposal = context.get('proposals', id)
      if (proposal.answer !== undefined) refuse('answered', {})
      if (!accept && word.trim() === '') throw new Refusal('invalid_request', { word: 'must not be empty' })
      context.update('proposals', id, { answer: accept ? 'accepted' : 'declined', ...(word.trim() === '' ? {} : { word: word.trim() }) })
      return accept ? reschedule(context, { id: proposal.phase, start: proposal.start, end: proposal.end }) : { moved: [], conflicts: [] }
    },
  }),
  signGate: call({
    run(context, { id }: Id) {
      const gate = context.get('gates', id)
      if (!gate.signers.some(({ person }) => person === context.user)) refuse('notASigner', { gate: gate.name })
      if (!gate.needs.every((need) => isMet(context, need))) refuse('gateNotReady', { gate: gate.name })
      context.update('gates', id, { signers: gate.signers.map((signer) => (signer.person === context.user ? { ...signer, at: context.now() } : signer)) })
    },
  }),
  /** A status note of a project; its health is the project's from now on. */
  postUpdate: call({
    body: { health: oneOf(healths), text: nonEmpty },
    run(context, { id }: Id, { health, text: said }) {
      context.get('projects', id)
      context.update('projects', id, { health })
      return context.insert('notes', { id: context.id(), project: id, by: context.user, at: context.now(), health, text: said })
    },
  }),
  /** Writes the figures down, moves what is open to the next cycle, or to the backlog, and starts that cycle. */
  closeCycle: call({
    body: { backlog: optional(stringList) },
    run(context, { id }: Id, { backlog = [] }) {
      const cycle = context.get('cycles', id)
      if (cycle.state !== 'current') refuse('cycleClosed', { cycle: id })
      const { cycles, issues, people } = context.tables
      const { scope, done } = reportCycle({ cycle, issues, people, today: today(context) })
      const next = cycles.find((each) => each.state === 'next')
        ?? context.insert('cycles', { id: String(cycle.number + 1), number: cycle.number + 1, start: addDays(cycle.start, 14), end: addDays(cycle.end, 14), state: 'next' })
      for (const issue of issues.filter((each) => each.cycle === cycle.number && isOpen(each))) {
        const back = backlog.includes(issue.id)
        const to = back ? null : next.number
        context.update('issues', issue.id, { cycle: to, week: back ? null : weeksOf(next)[0]!, rolled: cycle.number, added: null, ...(back ? { status: 'backlog' as const, started: null } : {}) })
        note(context, issue.id, { change: { what: 'cycle', from: cycle.number, to } }, context.user)
      }
      context.update('cycles', id, { state: 'done', planned: scope, done })
      context.update('cycles', next.id, { state: 'current' })
      context.insert('cycles', { id: String(next.number + 1), number: next.number + 1, start: addDays(next.start, 14), end: addDays(next.end, 14), state: 'next' })
      return { cycle: next.number }
    },
  }),
  markNotificationRead: call({
    upserts: 'notifications',
    run(context, { id }: Id) {
      context.update('notifications', id, { readAt: context.get('notifications', id).readAt ?? context.now() })
      return context.shown('notifications', id)
    },
  }),
  markNotificationUnread: call({
    upserts: 'notifications',
    run(context, { id }: Id) {
      context.update('notifications', id, { readAt: null })
      return context.shown('notifications', id)
    },
  }),
  markAllNotificationsRead: call({
    run(context) {
      for (const { id } of context.tables.notifications.filter((notice) => notice.readAt === null)) context.update('notifications', id, { readAt: context.now() })
    },
  }),
}
