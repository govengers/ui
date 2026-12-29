// Changing an agent: everything goes into a draft first; only a tested draft goes live.
import type { Agent, Cents, Draft, Id, Moment, Setup, State, ToolRule } from '../model'
import { kits } from '../data/kits'
import { askFirst, payAlone, payAny } from '../data/people'
import { you } from '../rules/runs'
import { sameRule } from '../rules/changes'
import { add, drop, find, get, set } from '../rules/tables'
import { compare, liveSetup, setupOf, verdictOf } from '../rules/tests'
import { euros } from '../rules/words'
import { done, log, refuse, type Command } from './command'

const same = (left: unknown, right: unknown): boolean => JSON.stringify(left) === JSON.stringify(right)
/** Of tools their rules: how often they were used is no change. */
const sameIn = (field: string, left: unknown, right: unknown): boolean => (field === 'tools' ? (left as ToolRule[]).every((tool) => sameRule(tool, (right as ToolRule[]).find(({ id }) => id === tool.id))) : same(left, right))
/** Its tests are history: the next draft has the same number. */
const withoutTests = (state: State, { id, draft }: Agent): State => (draft === null ? state : { ...state, tests: state.tests.map((test) => (test.agent === id && test.version === draft.version ? { ...test, dropped: true } : test)) })

/** The draft with these changes in it; what is as in the live version leaves it, and an empty draft is none. */
function drafted(state: State, agent: Agent, changes: Partial<Setup>, at: Moment): State {
  const live = liveSetup(agent)
  const all = Object.fromEntries(Object.entries({ ...agent.draft?.changes, ...changes }).filter(([field, value]) => !sameIn(field, value, live[field as keyof Setup]))) as Partial<Setup>
  // One that was never live keeps its draft, whatever is taken out of it: without one there would be nothing left to work on.
  const draft: Draft | null = Object.keys(all).length === 0 && agent.live > 0 ? null : { version: agent.live + 1, by: agent.draft?.by ?? you(state), at, changes: all, tested: null }
  // Changed back by hand it is gone as well.
  return set(draft === null ? withoutTests(state, get(state, 'agents', agent.id)) : state, 'agents', agent.id, { draft })
}

export const editDraft: Command<{ agent: Id; changes: Partial<Setup> }> = (state, { agent: id, changes }, at) => {
  const agent = get(state, 'agents', id)
  for (const field of ['perRun', 'sameStep', 'minutes'] as const) if (changes[field] != null && !(changes[field]! > 0)) return refuse('limit', undefined, field)
  const next = drafted(state, agent, changes, at)
  return next.agents === state.agents || same(get(next, 'agents', id).draft?.changes, agent.draft?.changes) ? done(state) : done(agent.draft === null ? log(next, at, `Began draft ${agent.live + 1}`, { agent: id }) : next)
}
/** Alone, asks, never, and up to which amount: the tool's rule in the draft. For refunds the text says it as well. */
export const setTool: Command<{ agent: Id; tool: Id; mode: 'alone' | 'asks' | 'never'; upTo?: Cents | null }> = (state, { agent: id, tool, mode, upTo = null }, at) => {
  if (upTo !== null && !(upTo > 0)) return refuse('limit', undefined, `${tool}.upTo`)
  const agent = get(state, 'agents', id)
  const setup = setupOf(agent)
  const tools = setup.tools.map((each) => (each.id === tool ? { ...each, mode, upTo: mode === 'alone' && each.money ? upTo : null } : each))
  const pays = id === 'refunds' && tool === 'pay'
  const instructions = pays ? saysPaying(setup.instructions, mode !== 'alone' ? askFirst : upTo === null ? payAny : payAlone.replace('€100', euros(upTo).replace('.00', ''))) : setup.instructions
  return editDraft(state, { agent: id, changes: { tools, instructions } }, at)
}
/** The instructions with the one sentence that says about paying what the switch says: ask about all, pay alone up to an amount and ask about the rest, or pay all. Whatever somebody has added beside it stays. */
function saysPaying(instructions: string, said: string): string {
  const present = instructions.match(paying)?.[0] ?? [askFirst, payAny].find((each) => instructions.includes(each))
  if (present !== undefined) return instructions.replace(present, said)
  // Somebody has taken it out: asking needs no sentence, paying alone does.
  return said === askFirst ? instructions : `${instructions}\n- ${said}`
}
const paying = /Pay refunds of up to €[\d,.]*\d per booking without asking\. List the others and ask\./
export const discardDraft: Command<{ agent: Id }> = (state, { agent: id }, at) => {
  const agent = get(state, 'agents', id)
  const { draft, live, name } = agent
  if (draft === null) return refuse('noDraft')
  // Without a version and without its draft there is nothing left of it.
  if (live === 0) return done(add(drop(state, 'agents', (each) => each.id === id), 'gone', { id }), 'agentGone', { name })
  return done(log(set(withoutTests(state, agent), 'agents', id, { draft: null }), at, `Discarded draft ${draft.version}`, { agent: id }), 'draftGone', { n: draft.version })
}
/** A new agent: a name, a job, and tools it may not use yet. Nothing of it is live before somebody puts it live. */
export const createAgent: Command<{ name: string; job: string; kit: Id }> = (state, { name: given, job: about, kit }, at) => {
  const name = given.trim()
  const job = about.trim()
  if (name === '') return refuse('name', undefined, 'name')
  if (state.agents.some((each) => each.name.toLowerCase() === name.toLowerCase())) return refuse('nameTaken', { name }, 'name')
  if (job === '') return refuse('job', undefined, 'job')
  const { tools, reads } = kits.find((each) => each.id === kit) ?? kits[0]!
  // Two names can come to the same address: "Group desk" and "Group-desk".
  const address = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agent'
  const id = Array.from({ length: state.agents.length + state.gone.length + 1 }, (_, n) => (n === 0 ? address : `${address}-${n + 1}`)).find((free) => find(state, 'agents', free) === undefined && find(state, 'gone', free) === undefined)!
  const agent: Agent = { id, name, job, icon: 'bot', owner: you(state), live: 0, draft: null, paused: null, budget: 1000, makes: ['result', 'results'], reads, questions: [], instructions: '', tools, model: 'Small', perRun: 100, sameStep: 10, minutes: 20 }
  const begun = add(state, 'agents', { ...agent, draft: { version: 1, by: you(state), at, changes: { instructions: job }, tested: null } })
  return done(log(begun, at, `Created ${name}`, { agent: id }), 'created', { name })
}
/** An old version as a new draft; it has to be tested like any other. The limits are no way of working: those of today stay. */
export const restoreVersion: Command<{ agent: Id; version: Id }> = (state, { agent: id, version }, at) => {
  const { number, setup: { instructions, tools, model } } = get(state, 'versions', version)
  const next = drafted(state, { ...get(state, 'agents', id), draft: null }, { instructions, tools, model }, at)
  return done(log(next, at, `Took version ${number} as a draft`, { agent: id }), 'restored', { n: number })
}

/** Goes live after a test of exactly this draft; with cases that are newly wrong or unknown only with a reason. */
export const publishDraft: Command<{ agent: Id; reason?: string }> = (state, { agent: id, reason = '' }, at) => {
  const agent = get(state, 'agents', id)
  const { draft } = agent
  if (draft === null) return refuse('noDraft')
  const test = find(state, 'tests', draft.tested)
  if (test === undefined && state.sets.some((each) => each.agent === id)) return refuse('untested', { n: draft.version })
  if (test?.state === 'running') return refuse('testing')
  if (test?.state === 'stopped') return refuse('untested', { n: draft.version })
  const { worse, missed, fresh } = test === undefined ? { worse: 0, missed: 0, fresh: 0 } : verdictOf(compare(state, test))
  // One that was left out for the test and counts again now is as unknown as one without an answer.
  if (worse + missed + fresh > 0 && reason.trim() === '') return refuse('worse', { n: worse + missed + fresh }, 'reason')
  const setup = setupOf(agent)
  const note = reason.trim() === '' ? noteOf(draft) : reason.trim()
  const live = set(state, 'agents', id, { ...setup, live: draft.version, draft: null })
  const kept = add(live, 'versions', { id: `${id}/${draft.version}`, agent: id, number: draft.version, at, by: you(state), note, setup, test: draft.tested })
  return done(log(kept, at, `Put version ${draft.version} live: ${note}`, { agent: id }), 'live', { name: agent.name, n: draft.version })
}
const fieldNames: Record<keyof Setup, string> = { instructions: 'instructions', tools: 'what it may do', model: 'model', perRun: 'limit per run', sameStep: 'limit for the same step', minutes: 'minutes per run' }
const noteOf = (draft: Draft): string => `Changed: ${Object.keys(draft.changes).map((field) => fieldNames[field as keyof Setup]).join(', ')}`

export const setBudget: Command<{ agent: Id; budget: Cents }> = (state, { agent: id, budget }, at) => {
  if (!Number.isInteger(budget) || budget <= 0) return refuse('budget', undefined, 'budget')
  const agent = get(state, 'agents', id)
  if (budget === agent.budget) return done(state)
  return done(log(set(state, 'agents', id, { budget }), at, `Budget ${euros(budget)} a month, was ${euros(agent.budget)}`, { agent: id }), 'budget', { name: agent.name })
}
/** A limit is a guard, not a way of working: it counts at once, without a test. */
export const setLimit: Command<{ agent: Id; perRun?: Cents | null; sameStep?: number | null; minutes?: number | null }> = (state, { agent: id, ...limits }, at) => {
  for (const [field, value] of Object.entries(limits)) if (value !== null && !(value > 0)) return refuse('limit', undefined, field)
  const { name } = get(state, 'agents', id)
  const text = [limits.perRun && `${euros(limits.perRun)} per run`, limits.sameStep && `the same step ${limits.sameStep} times at most`, limits.minutes && `${limits.minutes} minutes per run`].filter(Boolean).join(', ')
  return done(log(set(state, 'agents', id, limits), at, `Limit: ${text === '' ? 'none' : text}`, { agent: id }), 'limit', { name })
}
export const pauseAgent: Command<{ agent: Id; paused: boolean }> = (state, { agent: id, paused }, at) => {
  const { name } = get(state, 'agents', id)
  return done(log(set(state, 'agents', id, { paused: paused ? { by: you(state), at } : null }), at, paused ? 'Paused the agent' : 'Resumed the agent', { agent: id }), paused ? 'agentPaused' : 'agentResumed', { name })
}
