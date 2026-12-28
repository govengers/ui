// Testing a draft on the cases, repairing what it gets wrong, and keeping the cases right.
import { testTakes } from '../data/cases'
import { lookFirst } from '../data/people'
import type { Cents, Id, State } from '../model'
import { plan as cue } from '../play/plan'
import { add, get, nextId, set } from '../rules/tables'
import { caseCount, casesOf, costOfTest, liveSetup, setupOf, workingOf } from '../rules/tests'
import { second } from '../rules/time'
import { done, log, refuse, type Command, type Outcome } from './command'
import { editDraft } from './agent'

/**
 * All cases with the draft, or with the live version when there is none. It costs money, booked on the agent.
 * `late`: the provider is slow, and every thirteenth case gets no answer in time; the next test gets all of them.
 */
export const runTest: Command<{ set: Id; late?: boolean }> = (state, { set: id, late = false }, at) => {
  const { agent: agentId } = get(state, 'sets', id)
  const of = caseCount(state, id)
  if (of === 0) return refuse('noCases')
  if (state.tests.some((test) => test.set === id && test.state === 'running')) return refuse('testing')
  const agent = get(state, 'agents', agentId)
  const working = workingOf(setupOf(agent))
  const again = (state.tests.filter((each) => each.set === id).at(-1)?.missed.length ?? 0) > 0
  const missed = late && !again ? casesOf(state, id).filter((_, n) => n % 13 === 12).map((each) => each.id) : []
  const test = nextId(state, 'tests', 'TR-')
  const started = add(state, 'tests', { id: test, set: id, agent: agentId, version: agent.draft?.version ?? agent.live, ...working, against: { version: agent.live, ...workingOf(liveSetup(agent)) }, startedAt: at, done: 0, missed, state: 'running', ...costOfTest(working, of - missed.length) })
  const marked = agent.draft === null ? started : set(started, 'agents', agentId, { draft: { ...agent.draft, tested: test } })
  return done(log(cue(marked, at + (testTakes * second) / of, 'caseBack', null, { test }), at, `Tested ${agent.draft === null ? 'version' : 'draft'} ${agent.draft?.version ?? agent.live} on ${of} cases`, { agent: agentId }))
}
export const stopTest: Command<{ test: Id }> = (state, { test: id }) => {
  const test = get(state, 'tests', id)
  if (test.state !== 'running') return refuse('over')
  return done(set(state, 'tests', id, { state: 'stopped' }), 'testStopped', { n: test.done })
}
/** Puts the sentence that repairs the newly wrong cases into the draft, before the rule it belongs to, and tests again. */
export const addSuggestion: Command<{ set: Id; test?: boolean; late?: boolean }> = (state, { set: id, test = true, late = false }, at): Outcome => {
  const { agent: agentId } = get(state, 'sets', id)
  const agent = get(state, 'agents', agentId)
  const lines = setupOf(agent).instructions.split('\n')
  if (lines.includes(lookFirst)) return refuse('there')
  const place = lines.findIndex((line) => line.startsWith('- Pay refunds of up to'))
  lines.splice(place < 0 ? lines.length : place, 0, lookFirst)
  const edited = editDraft(state, { agent: agentId, changes: { instructions: lines.join('\n') } }, at)
  return test && 'state' in edited ? runTest(edited.state, { set: id, late }, at) : edited
}

/** The right answer was wrong. What was tested stays; the comparison is worked out anew. */
export const correctCase: Command<{ case: Id; right: Cents }> = (state, { case: id, right }, at) => {
  if (!Number.isInteger(right) || right < 0) return refuse('amount', undefined, 'right')
  const { set: from, n } = get(state, 'cases', id)
  return done(log(set(state, 'cases', id, { right }), at, `Corrected the right answer of case ${n}`, { agent: get(state, 'sets', from).agent }), 'caseCorrected', { n })
}
export const leaveOutCase: Command<{ case: Id; reason: string | null }> = (state, { case: id, reason }, at) => {
  if (reason !== null && reason.trim() === '') return refuse('leftOut', undefined, 'reason')
  const { set: from, n } = get(state, 'cases', id)
  return done(log(set(state, 'cases', id, { leftOut: reason }), at, reason === null ? `Took case ${n} back in` : `Left out case ${n}: ${reason}`, { agent: get(state, 'sets', from).agent }), reason === null ? 'caseBack' : 'caseOut', { n })
}
/** A real run as a case of the agent's set, with the right amount. */
export const keepAsCase: Command<{ run: Id; title: string; right: Cents }> = (state, { run: id, title, right }, at) => {
  const run = get(state, 'runs', id)
  const from = state.sets.find((each) => each.agent === run.agent)
  if (from === undefined || from.measure === 'section') return refuse('noSet')
  if (title.trim() === '') return refuse('empty', undefined, 'title')
  const n = Math.max(...state.cases.filter((each) => each.set === from.id).map((each) => each.n)) + 1
  return done(log(add(state, 'cases', { id: `${from.id}/${n}`, set: from.id, n, title: title.trim(), story: `From ${id}: ${run.title}.`, right, answers: {}, leftOut: null, keptAt: at }), at, `Kept ${id} as case ${n}`, { agent: run.agent, run: id }), 'caseKept', { n })
}
