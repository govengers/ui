// What a person can do in Lathwork. Each command sends the call of the same name, says in one toast
// what happened and offers the way back; a refusal comes back as its reason in words. A form passes
// `{ onFailure: 'throw' }` and shows the reason itself (useSubmit).
import { useI18n } from 'vue-i18n'
import { ApiError, type LiveCallOptions, type MutationTarget } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import type { Undo } from '@/fake/world'
import { errorText } from '../../../../ui/submit'
import { useUndo, type Change } from '../../../../ui/undo'
import { to } from './areas'
import type { Day } from './days'
import { useDirectory, type Directory } from './directory'
import type { Cycle, Gate, Health, Issue, IssueRow, Phase, Project, Status } from './model'
import type { Task } from './rules/issues'
import type { Move } from './rules/load'
import type { ProposalRead } from './server/dates'
import type { Acceptance } from './server/reads'
import { useWords } from './words'
import { calls } from './world'

type Named = Pick<Issue, 'id' | 'title'>
export type IssuePatch = Partial<Pick<IssueRow, 'title' | 'text' | 'project' | 'status' | 'assignee' | 'estimate' | 'priority' | 'cycle' | 'week' | 'labels' | 'blockedBy' | 'due' | 'reviewer'>>
/** `position`: its place in a column of the board; without it, below all others. */
export type NewIssue = Pick<IssueRow, 'title' | 'team'> & Partial<Pick<IssueRow, 'position'>> & IssuePatch
export interface Options { onFailure?: 'toast' | 'throw' | undefined }

/** The refusal of a rule (server/refuse.ts) as a sentence; `fields` are left out, for they are no fields of a form. */
class Refused extends Error {
  readonly status: number
  readonly code: string
  constructor(sentence: string, status: number, code: string) {
    super(sentence)
    this.status = status
    this.code = code
    this.name = 'Refused'
  }
}

/** `directory` is for the shell, which provides it and so finds none above itself. */
export function useCommands(directory: Directory = useDirectory()) {
  const { t, te } = useI18n()
  const connection = useLiveConnection()
  const { change } = useUndo()
  const { nameOf, firstNameOf, projectOf } = directory
  const words = useWords(directory)
  const say = (key: string, named: Record<string, unknown> = {}): string => t(`projects.did.${key}`, named, 1)

  async function send<Parameters extends object, Given, Answer>(target: MutationTarget<Parameters, Given, Answer>, parameters: Parameters, body: Given, options: LiveCallOptions<Answer> = {}): Promise<Answer> {
    try {
      return await connection.value.call(target, parameters as never, body as never, options as never) as Answer
    } catch (failure) {
      throw reasoned(failure)
    }
  }
  function reasoned(failure: unknown): unknown {
    const reason = failure instanceof ApiError ? failure.fields['reason'] : undefined
    return reason !== undefined && te(`projects.refused.${reason}`, 'en') ? new Refused(t(`projects.refused.${reason}`, { ...(failure as ApiError).fields }), (failure as ApiError).status, (failure as ApiError).code) : failure
  }
  /** Sends it with its way back; the answer, or undefined when it was refused and the toast has said why. `atOnce`: what the lists show meanwhile; `named`: what the toast says once the answer is there. */
  async function run<Parameters extends object, Given, Answer extends Undo>(text: string, target: MutationTarget<Parameters, Given, Answer>, parameters: Parameters, body: Given, { onFailure }: Options = {}, { atOnce, named }: { atOnce?: Omit<Answer, 'undo'> | undefined; named?: ((answer: Answer) => Pick<Change<Promise<Answer>>, 'text' | 'link'>) | undefined } = {}): Promise<Answer | undefined> {
    let answer: Answer | undefined
    const wanted: Change<Promise<Answer>> = {
      text, onFailure,
      do: async () => {
        answer = await send(target, parameters, body, atOnce === undefined ? {} : { optimistic: atOnce as Answer })
        // What was made has its number only now, and under it the way to it.
        Object.assign(wanted, named?.(answer))
        return answer
      },
      undo: takeBack,
    }
    await change(wanted)
    return answer
  }

  /** The way back of what the server answered to, by the token it gave. */
  const takeBack = async (answer: object): Promise<unknown> => {
    const { undo } = answer as Partial<Undo>
    return undo === undefined ? undefined : send(calls.undo, {}, { undo })
  }

  /** What a changed field says in the toast, by the field that weighs most; `count` when it is about several. */
  function changed(id: string, patch: IssuePatch, count = 1): string {
    const say = (key: string, named: Record<string, unknown>): string => t(`projects.did.${key}`, named, count)
    if (patch.status !== undefined) return say(patch.status === 'done' ? 'done' : patch.status === 'review' ? 'inReview' : patch.status === 'backlog' ? 'toBacklog' : 'status', { id, to: t(`projects.marks.${patch.status}`) })
    if (patch.assignee !== undefined) return patch.assignee === null ? say('unassigned', { id }) : say('assigned', { id, name: nameOf(patch.assignee) })
    if (patch.cycle !== undefined) return patch.cycle === null ? say('toBacklog', { id }) : say('toCycle', { id, number: patch.cycle })
    if (patch.estimate !== undefined) return say('estimated', { id, days: patch.estimate === null ? t('projects.noEstimate') : words.days(patch.estimate) })
    if (patch.priority !== undefined) return say('priority', { id, to: t(`projects.marks.${patch.priority}`) })
    if (patch.due !== undefined) return patch.due === null ? say('noDue', { id }) : say('due', { id, day: words.day(patch.due) })
    if (patch.project !== undefined) return patch.project === null ? say('noProject', { id }) : say('project', { id, name: projectOf(patch.project) })
    return say('changed', { id })
  }
  /** Its day and its status are what a sign goes by; the others follow from other issues, and wait for the server. */
  const signsAfter = ({ signs }: Issue, { due, status }: IssuePatch): Issue['signs'] => (status === 'done' || status === 'cancelled' ? [] : due === undefined || (due !== null && due <= words.today.value) === signs.includes('due') ? signs : due !== null && due <= words.today.value ? [...signs, 'due'] : signs.filter((sign) => sign !== 'due'))
  /** An issue as the lists show it while the server is asked: what was chosen stands there at once. */
  const planned = (issue: Named | Issue, patch: IssuePatch): Issue | undefined => ('signs' in issue ? {
    ...issue, ...patch, signs: signsAfter(issue, patch),
    ...(patch.assignee === undefined ? {} : { assigneeName: nameOf(patch.assignee) || null }), ...(patch.project === undefined ? {} : { projectName: projectOf(patch.project) || null }),
  } : undefined)
  const manyChanged = (count: number, patch: IssuePatch): string => changed(t('projects.issues', { n: count }, count), patch, count)

  return {
    /** A failure of a call that is not a command (a read, an upload), in words. */
    explain: (failure: unknown): string => errorText(reasoned(failure), t),
    /** For a block that sends the call itself and keeps the history. */
    takeBack,

    createIssue: (issue: NewIssue, options?: Options) => run(say('created', { title: issue.title }), calls.createIssue, {}, issue, options, { named: ({ id }) => ({ text: say('createdAs', { id, title: issue.title }), link: { text: id, to: to('issue', { params: { id } })! } }) }),
    /** `textWas`: the text a new one was written from (rules/issues.ts, `caughtUp`). */
    updateIssue: (issue: Named | Issue, patch: IssuePatch, { textWas, ...options }: Options & { textWas?: string | null | undefined } = {}) => run(changed(issue.id, patch), calls.updateIssue, { id: issue.id }, { ...patch, ...(textWas === undefined ? {} : { textWas }) }, options, { atOnce: planned(issue, patch) }),
    /** It waits for the other one from now on, or no longer. */
    linkIssue: ({ id }: Named, other: string, remove = false) => run(say(remove ? 'unlinked' : 'waits', { phase: id, other }), calls.linkIssue, { id }, { other, remove }),
    bulkUpdateIssues: (ids: readonly string[], patch: IssuePatch, options?: Options) => run(ids.length === 1 ? changed(ids[0]!, patch) : manyChanged(ids.length, patch), calls.bulkUpdateIssues, {}, { ids: [...ids], ...patch }, options),
    moveIssue: ({ id }: Named, status: Status, position: number) => run(changed(id, { status }), calls.moveIssue, { id }, { status, position }),
    deleteIssue: ({ id }: Named, options?: Options) => run(say('deleted', { id }), calls.deleteIssue, { id }, undefined, options),
    deleteIssues: (issues: readonly Named[], options?: Options) => run(issues.length === 1 ? say('deleted', { id: issues[0]!.id }) : t('projects.did.deletedMany', { n: issues.length }, issues.length), calls.bulkDeleteIssues, {}, { ids: issues.map(({ id }) => id) }, options),
    /** `task` as it shall be. */
    tickTask: ({ id }: Named, index: number, task: Task) => run(say(task.done ? 'taskDone' : 'taskOpen', { text: task.text }), calls.tickTask, { id }, { index, ...task }),
    /** `answers`: the entry with the question it answers. */
    addComment: ({ id }: Named, text: string, { answers, ...options }: Options & { answers?: string | undefined } = {}) => run(say('commented', { id }), calls.addComment, { id }, { text, ...(answers === undefined ? {} : { answers }) }, options),

    approveReview: ({ id }: Named, text = '', options?: Options) => run(say('approved', { id }), calls.approveReview, { id }, { text }, options),
    requestChanges: ({ id, assignee }: Named & Pick<Issue, 'assignee'>, text: string, options?: Options) => run(say('sentBack', { id, name: firstNameOf(assignee) }), calls.requestChanges, { id }, { text }, options),
    acceptIssue: ({ id }: Named, given: Acceptance & { text?: string }, options?: Options) => run(say(given.cycle === null ? 'acceptedLater' : 'accepted', { id, name: firstNameOf(given.assignee), number: given.cycle }), calls.acceptIssue, { id }, { ...given, estimate: given.estimate! }, options),
    declineIssue: ({ id }: Named, reason: string, options?: Options) => run(say('declined', { id }), calls.declineIssue, { id }, { reason }, options),
    decideProposal: ({ id, phaseName, start, end }: Pick<ProposalRead, 'id' | 'phaseName' | 'start' | 'end'>, accept: boolean, word?: string, options?: Options) => run(say(accept ? 'datesMoved' : 'datesKept', { phase: phaseName, dates: words.span(start, end) }), calls.decideProposal, { id }, { accept, ...(word === undefined ? {} : { word }) }, options),

    movePhase: ({ id, name }: Pick<Phase, 'id' | 'name'>, dates: { start: Day; end: Day; alone?: boolean; rebook?: boolean }, options?: Options) => run(say('phaseMoved', { phase: name, dates: words.span(dates.start, dates.end) }), calls.movePhase, { id }, dates, options),
    moveGate: ({ id, name }: Pick<Gate, 'id' | 'name'>, date: Day, options?: Options) => run(say('phaseMoved', { phase: name, dates: words.Day(date) }), calls.moveGate, { id }, { date }, options),
    createPhase: (phase: Omit<Phase, 'id' | 'fixed' | 'done'>, options?: Options) => run(say('phaseCreated', { phase: phase.name, project: projectOf(phase.project) }), calls.createPhase, {}, phase, options),
    renamePhase: ({ id }: Pick<Phase, 'id'>, name: string, options?: Options) => run(say('phaseRenamed', { phase: name }), calls.updatePhase, { id }, { name }, options),
    finishPhase: ({ id, name }: Pick<Phase, 'id' | 'name'>, done = true) => run(say(done ? 'phaseDone' : 'phaseOpen', { phase: name }), calls.updatePhase, { id }, { done }),
    deletePhase: ({ id, name }: Pick<Phase, 'id' | 'name'>, options?: Options) => run(say('phaseDeleted', { phase: name }), calls.deletePhase, { id }, undefined, options),
    linkPhases: ({ id, name }: Pick<Phase, 'id' | 'name'>, after: Pick<Phase, 'id' | 'name'>, remove = false, options?: Options) => run(say(remove ? 'unlinked' : 'linked', { phase: name, other: after.name }), calls.linkPhases, { id }, { after: after.id, remove }, options),
    signGate: ({ id, name }: Pick<Gate, 'id' | 'name'>) => run(say('signed', { gate: name }), calls.signGate, { id }, undefined),
    postUpdate: ({ id, name }: Pick<Project, 'id' | 'name'>, health: Health, text: string, options?: Options) => run(say('noted', { project: name }), calls.postUpdate, { id }, { health, text }, options),
    /** To somebody, to another week, or with null out of the plan; the toast names what changes. */
    planIssue: ({ id, assignee, week: was }: Pick<Issue, 'id' | 'assignee' | 'week'>, person: string | null, week: Day | null, options?: Options) => {
      const about = { id, name: nameOf(person), week: week === null ? '' : words.week(week) }
      return run(say(person === null || week === null ? 'unplanned' : person === assignee ? 'plannedWeek' : week === was ? 'planned' : 'plannedBoth', about), calls.planIssue, { id }, { person, week }, options)
    },
    applyPlan: (moves: readonly Move[], options?: Options) => run(t('projects.did.balanced', { n: moves.length }, moves.length), calls.applyPlan, {}, { moves: [...moves] }, options),
    closeCycle: ({ id, number }: Pick<Cycle, 'id' | 'number'>, backlog: readonly string[] = [], options?: Options) => run(say('closed', { number }), calls.closeCycle, { id }, { backlog: [...backlog] }, options),
  }
}
export type Commands = ReturnType<typeof useCommands>
