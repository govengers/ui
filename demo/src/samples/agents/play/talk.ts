// How an answer comes about: the agent looks at one thing after the other, then its words come in, and
// what it writes along with them stands there. Everything is in line on the clock, so it can be stopped at
// any moment. The work of some agents is answering (Handbook): each answer of theirs is a run.
import type { Answer } from '../data/answers'
import { message } from '../data/threads'
import type { About, Agent, Doc, Id, Message, Moment, PlanStep, State, Writing } from '../model'
import { doingOf, isAnswering } from '../rules/chat'
import { nameOf, nextStep, planTo, turn, you } from '../rules/runs'
import { add, find, get, nextId, set } from '../rules/tables'
import { second } from '../rules/time'
import { titleOf } from '../rules/words'
import { onward } from './onward'
import { plan } from './plan'

/** So long it looks at one thing, and so many words come in at once. */
export const look = 0.9 * second
const tick = 0.12 * second
const atOnce = 3
const ticks = (text: string): number => Math.ceil(text.split(' ').length / atOnce)
/** How long an answer takes from its first look to its last word. */
export const takes = ({ steps, text }: Pick<Message, 'steps' | 'text'>): Moment => steps.length * look + (ticks(text) - 1) * tick

export interface Reply { thread: Id; after: Id; answer: Omit<Answer, 'by' | 'words' | 'text' | 'without'> & { text: string; breaks?: string }; about?: About[] }
/** Puts an answer in line behind a message. */
export function reply(state: State, { thread, after, answer }: Reply, at: Moment): State {
  const agent = get(state, 'agents', get(state, 'threads', thread).agent)
  const id = nextId(state, 'messages', 'M-')
  const { text, steps, cites = [], gap = null, opens = null, writes = null, next = [], breaks = null } = answer
  const question = get(state, 'messages', after).text
  const begun = agent.makes[0] === 'answer' ? answeringRun(state, agent, question, steps, at) : { state, run: null }
  const version = opens === null ? null : get(state, 'docs', opens).versions.at(-1)!.n
  const added = add(begun.state, 'messages', message({ id, thread, after, from: agent.id, at, text, steps, step: 0, cites, gap, next, opens, version, writes, breaks, run: begun.run, state: 'thinking', words: 0, ended: null }))
  return plan(added, at + look, 'look', begun.run, { message: id })
}
function answeringRun(state: State, agent: Agent, question: string, steps: string[], at: Moment): { state: State; run: Id } {
  const run = nextId(state, 'runs', 'R-')
  const by = you(state)
  const texts = ['Read the question', 'Search the manuals', 'Answer']
  const added = add(state, 'runs', {
    id: run, agent: agent.id, version: agent.live, title: titleOf(question, 60).replace(/[?.!]$/, ''), state: 'working', line: `Reading the manuals for ${nameOf(state, by)}`, progress: null, from: 'person', by, startedAt: at, since: at, before: [], cost: 0, results: 0,
    plan: texts.map((text, index): PlanStep => ({ id: `${run}/${index + 1}`, text, state: index === 0 ? 'done' : index === 1 ? 'doing' : 'open', ...(text === 'Answer' ? { needed: `${nameOf(state, by)} waits for it.` } : {}) })), files: [], told: null, continues: null,
  })
  return { state: nextStep(added, run, { at, seconds: null, cents: 1, doing: doingOf(steps[0]!), done: steps[0]!, asked: question }), run }
}

/** One more thing it has looked at. */
export function looked(state: State, id: Id, at: Moment): State {
  const found = find(state, 'messages', id)
  if (found === undefined || found.state === 'stopped') return state
  const { run, steps } = found
  const step = found.step + 1
  const next = steps[step]
  const seen = set(state, 'messages', id, { step })
  if (next !== undefined) {
    const working = run === null ? seen : nextStep(seen, run, { at, seconds: null, cents: 1, doing: doingOf(next), done: next })
    return plan(working, at + look, 'look', run, { message: id })
  }
  if (run === null) return wrote(seen, id, at)
  const person = nameOf(state, get(state, 'runs', run).by)
  return wrote(nextStep(planTo(seen, run, 'Answer'), run, { at, seconds: null, cents: 5, kind: 'answer', doing: `Answering ${person}`, done: `Answered ${person}` }), id, at)
}

/** The next words of it; with the first ones whatever it writes besides stands there. */
export function wrote(state: State, id: Id, at: Moment): State {
  const found = find(state, 'messages', id)
  if (found === undefined || found.state === 'stopped') return state
  const { run, writes, breaks } = found
  const filed = writes === null ? state : put(state, id, writes, at)
  const all = found.text.split(' ').length
  const words = Math.min(all, found.words + atOnce)
  if (words < all) return plan(set(filed, 'messages', id, { words, state: 'writing' }), at + tick, 'write', run, { message: id })
  const over = set(filed, 'messages', id, { words, state: breaks === null ? 'done' : 'broken', ended: at })
  if (run === null) return over
  const asked = get(over, 'runs', run)
  // The marks lead to sources beside the conversation; in the run there is nothing they could lead to.
  return onward(over, run, at, { line: `Answered ${nameOf(over, asked.by)} in ${Math.max(1, Math.round((at - found.at) / 1000))} s`, results: 1 }, { back: found.text.replace(/\s*\[\d+\]/g, '') })
}

/** What was written becomes a document of the conversation, or the next version of one. The same once more is no new version. */
function put(state: State, id: Id, { document, title, kind, markdown, what }: Writing, at: Moment): State {
  const { thread, from: by } = get(state, 'messages', id)
  const there: Doc | undefined = state.docs.find((doc) => (document === null ? doc.thread === thread && doc.title === title : doc.id === document))
  const last = there?.versions.at(-1)
  if (there !== undefined && last !== undefined && last.markdown === markdown) return set(state, 'messages', id, { writes: null, opens: there.id, version: last.n })
  const n = (last?.n ?? 0) + 1
  const version = { n, at, by, markdown, what: there !== undefined && document === null ? 'Written again' : what }
  const doc = there?.id ?? nextId(state, 'docs', 'D-')
  const filed = there === undefined ? add(state, 'docs', { id: doc, thread, title, kind, versions: [version] }) : set(state, 'docs', doc, { versions: [...there.versions, version] })
  return set(filed, 'messages', id, { writes: null, opens: doc, version: n })
}

/** Stops the answer that is under way: what has come in stays. */
export function hush(state: State, thread: Id, at: Moment): State {
  const found = state.messages.find((each) => each.thread === thread && ['thinking', 'writing'].includes(each.state) && isAnswering(state, thread))
  if (found === undefined) return state
  // Its run rests with everything it has in line, and can be told to go on.
  if (found.run !== null) return turn(state, found.run, 'stopped', 'Stopped before the answer was there', at)
  return { ...set(state, 'messages', found.id, { state: 'stopped', ended: at }), cues: state.cues.filter((cue) => cue.given['message'] !== found.id) }
}
