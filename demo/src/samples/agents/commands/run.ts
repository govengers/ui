// Steering a run: tell it something, stop it, go on, change its plan, start one.
import type { Cue, Id, Moment, PlanStep, Run, State } from '../model'
import { delay, plan as cue, wake } from '../play/plan'
import { answerToTask } from '../rules/reply'
import { canContinue, endStep, hears, isWorking, isYours, lastStep, nameOf, nextStep, ofTask, turn, you } from '../rules/runs'
import { add, drop, find, get, nextId, set } from '../rules/tables'
import { second } from '../rules/time'
import { count, titleOf } from '../rules/words'
import { done, log, refuse, type Command } from './command'

const running = (state: State, id: Id): Run | undefined => {
  const run = find(state, 'runs', id)
  return run !== undefined && isWorking(run) ? run : undefined
}

const listening = (state: State, id: Id): Run | undefined => {
  const run = find(state, 'runs', id)
  return run !== undefined && hears(state, run) ? run : undefined
}

/** How the line about a message begins; the activity of a run shows the message itself instead. */
export const toldIt = 'Told it: '
/** A message to a run: read after its present step, or at once, which ends that step. One that waits for somebody or was stopped reads it when it goes on. */
export const steerRun: Command<{ run: Id; text: string; now?: boolean }> = (state, { run: id, text, now = false }, at) => {
  if (text.trim() === '') return refuse('empty', undefined, 'message')
  const run = listening(state, id)
  if (run === undefined) return refuse('overTold')
  // What it has not read yet goes along: it reads both at once.
  const words = run.told === null ? text.trim() : `${run.told.text}\n${text.trim()}`
  const told = log(set(state, 'runs', id, { told: { text: words, by: you(state), at } }), at, `${toldIt}${text.trim()}`, { run: id })
  // Read as soon as a step ends (rules/runs.ts, hear). Until then it stands over the field with its own way back: no toast.
  if (!now || !isWorking(run)) return done(told)
  const step = lastStep(state, id)
  const cut = step?.state === 'running' ? step : undefined
  const ended = cut === undefined ? told : endStep(told, id, at, { state: 'stopped', done: run.progress === null ? `${cut.done}: interrupted` : `${cut.done}: interrupted at ${run.progress.done} of ${run.progress.of}` })
  // Two seconds to read it; everything else of this run comes that much later. How far it was stands there meanwhile.
  const reads = set(delay(ended, (each) => (each === id ? reading : 0)), 'runs', id, { line: 'Reads your message' })
  return done(cue(reads, at + reading, 'resume', id, { line: run.line, ...(cut === undefined ? {} : { doing: cut.doing, done: cut.done, asked: cut.asked, after: run.progress?.done ?? 0 }) }), 'interrupted')
}
const reading = 2 * second
export const takeBackMessage: Command<{ run: Id }> = (state, { run: id }) => {
  if (find(state, 'runs', id)?.told == null) return refuse('read')
  return done(set(state, 'runs', id, { told: null }))
}

/** Its cues rest from now on; continueRun shifts them. */
export const stopRun: Command<{ run: Id }> = (state, { run: id }, at) => {
  const run = running(state, id)
  if (run === undefined) { const now = find(state, 'runs', id); return refuse(now !== undefined && isYours(now) ? 'yours' : 'over') }
  const kept = run.files.length === 0 ? '' : `, ${count(run.files.length, ['changed file is', 'changed files are'])} kept`
  return done(log(turn(state, id, 'stopped', `Stopped by you${kept}`, at, { progress: run.progress }), at, `Stopped the run${kept}`, { run: id }), 'stopped', { title: run.title })
}
export const continueRun: Command<{ run: Id }> = (state, { run: id }, at) => {
  const run = get(state, 'runs', id)
  if (run.state !== 'stopped') return refuse('over')
  if (!canContinue(state, run)) return refuse('nothingLeft')
  const before = run.before.at(-1)
  const line = lastStep(state, id)?.doing ?? 'Goes on'
  const on = turn(state, id, before?.state === 'waiting' ? 'waiting' : 'working', line, at, { progress: run.progress })
  return done(log(wake(on, run, at), at, 'Let it go on', { run: id }), 'continued')
}
export const discardChanges: Command<{ run: Id }> = (state, { run: id }, at) => {
  const run = get(state, 'runs', id)
  if (run.files.length === 0) return refuse('nothingToDiscard')
  const cleared = drop(set(state, 'runs', id, { files: [], line: 'Stopped by you, the changes are gone' }), 'cues', (each) => each.run === id)
  return done(log(cleared, at, `Discarded ${count(run.files.length, ['changed file', 'changed files'])}`, { run: id }), 'discarded', { n: run.files.length })
}

/** Goes on from a step that failed, in a new run that knows the old one. From one that went well there is nothing to try. */
export const retryFrom: Command<{ run: Id; step: Id }> = (state, { run: id, step }, at) => {
  const run = get(state, 'runs', id)
  const from = get(state, 'steps', step)
  if (from.state !== 'failed') return refuse('wentWell')
  const next = nextId(state, 'runs', 'R-')
  const old: Pick<PlanStep, 'text' | 'state'>[] = run.plan.length > 0 ? run.plan.filter(({ state: was }) => was !== 'dropped') : [{ text: from.doing, state: 'open' }, { text: 'Check the result', state: 'open' }]
  // What had been done before it stays done.
  const first = Math.max(0, old.findIndex(({ state: was }) => was !== 'done'))
  const plan = old.map(({ text }, index): PlanStep => ({ id: `${next}/${index + 1}`, text, state: index < first ? 'done' : index === first ? 'doing' : 'open' }))
  const { limit: _, asks: __, may: ___, ...rest } = run
  const begun = begin(state, { ...rest, id: next, from: 'person', by: you(state), continues: id, files: [], plan }, at, { doing: from.doing, done: from.done, asked: from.asked }, 'tried', { step, line: 'Done, what it did stands in its steps' })
  return done(log(begun, at, `Tried again from "${from.doing}" as ${next}`, { run: id }), 'retried', { run: next })
}

function begin(state: State, run: Run, at: Moment, step: { doing: string; done?: string; asked?: string; back?: string }, first: string, end: Cue['given']): State {
  const { live } = get(state, 'agents', run.agent)
  const fresh: Run = { ...run, version: live, state: 'working', line: step.doing, progress: null, startedAt: at, since: at, before: [], cost: 0, results: 0, told: null }
  const started = nextStep(add(state, 'runs', fresh), run.id, { at, seconds: null, cents: 1, ...step })
  return cue(started, at + 8 * second, first, run.id, { seconds: 12, ...end })
}

/** How the line about its beginning starts; under the name of the run it is said without the name. */
export const startedIt = (run: Id): string => `Started ${run}: `
/** New task: what to do, which agent, now or at a moment. */
export const startTask: Command<{ agent: Id; text: string }> = (state, { agent: id, text }, at) => {
  if (text.trim() === '') return refuse('task', undefined, 'task')
  const agent = find(state, 'agents', id)
  if (agent === undefined) return refuse('agent', undefined, 'agent')
  if (agent.live === 0) return refuse('notLive', { name: agent.name }, 'agent')
  if (agent.paused !== null) return refuse('paused', { name: agent.name }, 'agent')
  if (state.fleet[0]!.paused !== null) return refuse('fleetPaused')
  const run = nextId(state, 'runs', 'R-')
  const task = text.trim()
  const title = titleOf(task, 90)
  const plan = ['Read the task', ...ofTask].map((step, index): PlanStep => ({ id: `${run}/${index + 1}`, text: step, state: index === 0 ? 'doing' : 'open', ...(step === 'Answer' ? { needed: `${nameOf(state, you(state))} waits for it.` } : {}) }))
  const { looked, text: answer, isFound } = answerToTask(state, agent, task)
  const started = begin(state, { id: run, agent: id, version: agent.live, title, state: 'working', line: '', progress: null, from: 'person', by: you(state), startedAt: at, since: at, before: [], cost: 0, results: 0, plan, files: [], told: null, continues: null }, at, { doing: 'Reading the task', done: 'Read the task', ...(title === task ? {} : { back: task }) }, 'stepEnds', {
    looked, answer, line: isFound ? `Answered ${nameOf(state, you(state))}` : 'Found nothing about it',
    // Money that was paid, a change that was merged: a task brings none of it. It can only be answered.
    results: isFound && agent.makes[0] === 'answer' ? 1 : 0,
  })
  return done(log(started, at, `${startedIt(run)}${title}`, { run, agent: id }), 'started', { name: agent.name, run })
}

export type PlanEdit = { run: Id } & ({ add: string } | { drop: Id } | { take: Id } | { move: Id; by: -1 | 1 })
/** Only what has not begun can be changed. */
export const editPlan: Command<PlanEdit> = (state, edit, at) => {
  const run = listening(state, edit.run)
  if (run === undefined) return refuse('over')
  const change = (plan: PlanStep[], text: string) => done(log(set(state, 'runs', run.id, { plan }), at, text, { run: run.id }), 'plan')
  if ('add' in edit) {
    if (edit.add.trim() === '') return refuse('empty', undefined, 'step')
    // At the end, but before what has to come last: after the review nothing of it would be reviewed.
    let at = run.plan.length
    while (run.plan[at - 1]?.state === 'open' && run.plan[at - 1]!.needed !== undefined) at--
    return change([...run.plan.slice(0, at), { id: `${run.id}/${run.plan.length + 1}`, text: edit.add.trim(), state: 'open', byYou: true }, ...run.plan.slice(at)], `Added to the plan: ${edit.add.trim()}`)
  }
  const id = 'drop' in edit ? edit.drop : 'take' in edit ? edit.take : edit.move
  const from = run.plan.findIndex((step) => step.id === id)
  const step = run.plan[from]
  if (step === undefined || step.state === 'done' || step.state === 'doing') return refuse('begun')
  if (step.needed !== undefined && !('take' in edit)) return refuse('needed', { step: step.text, why: step.needed })
  if ('drop' in edit) return change(run.plan.map((each) => (each.id === id ? { ...each, state: 'dropped' } : each)), `Took out of the plan: ${step.text}`)
  if ('take' in edit) return change(run.plan.map((each) => (each.id === id ? { ...each, state: 'open' } : each)), `Put back into the plan: ${step.text}`)
  const other = run.plan[from + edit.by]
  if (other === undefined || other.state === 'done' || other.state === 'doing') return refuse('begun')
  if (other.needed !== undefined) return refuse('needed', { step: other.text, why: other.needed })
  const plan = [...run.plan]
  plan[from] = other
  plan[from + edit.by] = step
  return change(plan, `Moved in the plan: ${step.text}`)
}
