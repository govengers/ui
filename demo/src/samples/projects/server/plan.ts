// The calls about the timeline and about whole cycles.
import { flag, nonEmpty, oneOf, optional, stringList, text } from '../../../fake/rules'
import { Refusal } from '../../../fake/query'
import { worldOf } from '../../../fake/world'
import { addDays } from '../days'
import { healths, priorities, type Gate, type Shown, type Tables } from '../model'
import { reportCycle, weeksOf } from '../rules/cycle'
import { isOpen } from '../rules/issues'
import { weekFor } from '../rules/load'
import { comesAfter, planOf, push, stateOf, type Dates, type Push } from '../rules/push'
import { note, today, type Context } from './change'
import { refuse } from './refuse'

const { call } = worldOf<Tables, Shown>()
type Id = { id: string }

const gateOf = (context: Context, id: string) => context.tables.gates.find((gate) => gate.id === id)
const isSigned = (gate: Pick<Gate, 'signers'>): boolean => gate.signers.every(({ at }) => at !== null)
/** New dates for a phase or a gate, and for everything that has to give way. */
function reschedule(context: Context, change: Dates, how: Parameters<typeof push>[2] = {}): Push {
  const result = push(planOf(context.tables, today(context)), change, how)
  for (const { id, start, end } of [change, ...result.moved]) {
    if (gateOf(context, id)) context.update('gates', id, { date: end })
    else context.update('phases', id, { start, end })
  }
  return result
}
const ordered = (start: string, end: string): void => {
  if (end < start) throw new Refusal('invalid_request', { end: 'must not be before the start' })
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
      ordered(start, end)
      if (phase.done) refuse('phaseDone', { phase: phase.name })
      if (phase.fixed && !rebook) refuse('phaseBooked', { phase: phase.name })
      if (!phase.fixed && stateOf(phase, today(context)) === 'running' && (start !== phase.start || (end < phase.end && end < today(context)))) refuse('phaseRuns', { phase: phase.name })
      // The slot is taken now, and nobody knows of another one yet.
      if (phase.fixed && start === phase.fixed.next) context.update('phases', id, { fixed: { why: phase.fixed.why, cost: phase.fixed.cost, currency: phase.fixed.currency } })
      return reschedule(context, { id, start, end }, { alone })
    },
  }),
  /** Another day for a gate. Nothing waits for it, so nothing else moves; once everybody has signed it stands. */
  moveGate: call({
    body: { date: nonEmpty },
    run(context, { id }: Id, { date }) {
      const gate = context.get('gates', id)
      if (isSigned(gate)) refuse('gateSigned', { gate: gate.name })
      return reschedule(context, { id, start: date, end: date })
    },
  }),
  /** A phase of a project, after the ones it waits for. */
  createPhase: call({
    body: { project: nonEmpty, name: nonEmpty, start: nonEmpty, end: nonEmpty, after: optional(stringList) },
    run(context, _, { project, name, start, end, after = [] }) {
      context.get('projects', project)
      ordered(start, end)
      for (const other of after) context.get('phases', other)
      return context.insert('phases', { id: context.id(), project, name: name.trim(), start, end, after })
    },
  }),
  /** Another name, or that it is done; done, it keeps its dates and nothing pushes it any more. */
  updatePhase: call({
    body: { name: optional(nonEmpty), done: optional(flag) },
    run(context, { id }: Id, { name, done }) {
      context.get('phases', id)
      context.update('phases', id, { ...(name === undefined ? {} : { name: name.trim() }), ...(done === undefined ? {} : { done }) })
    },
  }),
  /** Takes it out of the plan: what waited for it no longer does, and nobody is asked about its dates. */
  deletePhase: call({
    run(context, { id }: Id) {
      const { phases, gates, proposals } = context.tables
      const { name, fixed, done } = context.get('phases', id)
      if (fixed && !done) refuse('phaseKept', { phase: name })
      for (const phase of phases.filter(({ after }) => after.includes(id))) context.update('phases', phase.id, { after: phase.after.filter((each) => each !== id) })
      for (const gate of gates.filter(({ needs }) => needs.some(({ phase }) => phase === id))) context.update('gates', gate.id, { needs: gate.needs.filter(({ phase }) => phase !== id) })
      for (const proposal of proposals.filter(({ phase }) => phase === id)) context.remove('proposals', proposal.id)
      context.remove('phases', id)
    },
  }),
  /** This phase starts after the other one from now on, or no longer does; a gate asks for it, or no longer. No dates change: what begins too early now is seen in the plan, and somebody decides what goes. */
  linkPhases: call({
    body: { after: nonEmpty, remove: optional(flag) },
    run(context, { id }: Id, { after, remove }) {
      if (gateOf(context, after)) refuse('afterGate', { gate: context.get('gates', after).name })
      const other = context.get('phases', after)
      const gate = gateOf(context, id)
      if (gate) {
        if (isSigned(gate)) refuse('gateSigned', { gate: gate.name })
        const rest = gate.needs.filter((need) => need.phase !== after)
        return void context.update('gates', id, { needs: remove ? rest : [...rest, { text: other.name, phase: after }] })
      }
      const phase = context.get('phases', id)
      if (remove) return void context.update('phases', id, { after: phase.after.filter((each) => each !== after) })
      if (id === after || comesAfter(context.tables.phases, after, id)) refuse('phaseCircle', { phase: phase.name, other: other.name })
      if (!phase.after.includes(after)) context.update('phases', id, { after: [...phase.after, after] })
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
      // The most urgent first: it takes the first week in which its person has room, so that who fits into the cycle fits into its weeks.
      for (const issue of issues.filter((each) => each.cycle === cycle.number && isOpen(each)).sort((left, right) => priorities.indexOf(left.priority) - priorities.indexOf(right.priority))) {
        const back = backlog.includes(issue.id)
        const to = back ? null : next.number
        const week = back ? null : weekFor(issue, context.tables.issues.filter(({ id }) => id !== issue.id), people, weeksOf(next))
        context.update('issues', issue.id, { cycle: to, week, rolled: [...issue.rolled, { cycle: cycle.number, added: issue.added, days: issue.estimate ?? 0, to }], added: null, ...(back ? { status: 'backlog' as const, started: null } : {}) })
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
