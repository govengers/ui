// Testing a draft on the cases, repairing what it gets wrong, and keeping the cases right.
import { testTakes } from '../data/cases'
import { lookFirst, payAny } from '../data/people'
import { sections } from '../data/questionCases'
import type { Cents, Id, State } from '../model'
import { plan as cue } from '../play/plan'
import { sectionOf } from '../rules/chat'
import { add, get, nextId, set } from '../rules/tables'
import { caseCount, casesOf, costOfTest, liveSetup, questionsOf, setupOf, workedOut, workingOf } from '../rules/tests'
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
  const cases = casesOf(state, id).map((each) => each.id)
  const missed = late && !again ? cases.filter((_, n) => n % 13 === 12) : []
  const test = nextId(state, 'tests', 'TR-')
  const started = add(state, 'tests', { id: test, set: id, agent: agentId, version: agent.draft?.version ?? agent.live, ...working, against: { version: agent.live, ...workingOf(liveSetup(agent)) }, startedAt: at, cases, done: 0, missed, state: 'running', ...costOfTest(working, of - missed.length) })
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
  const place = lines.findIndex((line) => line.includes('Pay refunds of up to') || line.includes(payAny))
  lines.splice(place < 0 ? lines.length : place, 0, lookFirst)
  const edited = editDraft(state, { agent: agentId, changes: { instructions: lines.join('\n') } }, at)
  return test && 'state' in edited ? runTest(edited.state, { set: id, late }, at) : edited
}

/** The right answer was wrong. What the agent has answered stays; whether that was right is worked out anew. */
export const correctCase: Command<{ case: Id; right: Cents }> = (state, { case: id, right }, at) => {
  if (!Number.isInteger(right) || right < 0) return refuse('amount', undefined, 'right')
  const { set: from, n, right: before, worked = before } = get(state, 'cases', id)
  return done(log(set(state, 'cases', id, { right, worked }), at, `Corrected the right answer of case ${n}`, { agent: get(state, 'sets', from).agent }), 'caseCorrected', { n })
}
export const leaveOutCase: Command<{ case: Id; reason: string | null }> = (state, { case: id, reason }, at) => {
  if (reason !== null && reason.trim() === '') return refuse('leftOut', undefined, 'reason')
  const { set: from, n } = get(state, 'cases', id)
  return done(log(set(state, 'cases', id, { leftOut: reason }), at, reason === null ? `Took case ${n} back in` : `Left out case ${n}: ${reason}`, { agent: get(state, 'sets', from).agent }), reason === null ? 'caseBack' : 'caseOut', { n })
}
/** An answer in the chat that was wrong, as a question of the agent's set, with the section it should have stood on; 0: none, it should have named a person. */
export const keepQuestion: Command<{ message: Id; title: string; right: number | null }> = (state, { message: id, title, right }, at) => {
  const answer = get(state, 'messages', id)
  const from = questionsOf(state, answer.from)
  if (from === undefined) return refuse('noSet')
  if (state.cases.some((each) => each.from === id)) return refuse('keptCase')
  if (title.trim() === '') return refuse('empty', undefined, 'title')
  if (right === null || (right !== 0 && !(right in sections))) return refuse('section', undefined, 'right')
  const n = nextCase(state, from.id)
  // The version that is live has given this answer, so it is the one that gets the question wrong.
  const said = sectionOf(state, answer) ?? 0
  const answers = said === right ? {} : { [get(state, 'agents', answer.from).model]: { amount: said } }
  const story = `Asked in the chat.${answer.why === null ? '' : ` What was wrong with the answer: ${answer.why}${/[.!?]$/.test(answer.why) ? '' : '.'}`}`
  return done(log(add(state, 'cases', { id: `${from.id}/${n}`, set: from.id, n, title: title.trim(), story, right, answers, leftOut: null, keptAt: at, from: id }), at, `Kept an answer as case ${n}`, { agent: answer.from }), 'caseKept', { n })
}
const nextCase = (state: State, id: Id): number => Math.max(...state.cases.filter((each) => each.set === id).map((each) => each.n)) + 1
/** A real run as a case of the agent's set, with the right amount. */
export const keepAsCase: Command<{ run: Id; title: string; right: Cents }> = (state, { run: id, title, right }, at) => {
  const run = get(state, 'runs', id)
  const from = state.sets.find((each) => each.agent === run.agent)
  if (from === undefined || from.measure === 'section') return refuse('noSet')
  if (state.cases.some((each) => each.from === id)) return refuse('keptCase')
  if (title.trim() === '') return refuse('empty', undefined, 'title')
  // Its own amount, never the one it should have been: or a test would find it right whatever it does.
  const answers = workedOut(state, id)
  if (answers === undefined) return refuse('noAmount')
  const n = nextCase(state, from.id)
  return done(log(add(state, 'cases', { id: `${from.id}/${n}`, set: from.id, n, title: title.trim(), story: `${run.title}.`, right, answers, leftOut: null, keptAt: at, from: id }), at, `Kept ${id} as case ${n}`, { agent: run.agent, run: id }), 'caseKept', { n })
}
