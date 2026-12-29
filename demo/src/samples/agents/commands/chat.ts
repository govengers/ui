// The conversations: a question and its answer, other tries of both, the documents an agent writes, and
// what it may only ask for. What an answer says is worked out in rules/reply.ts, how it comes in play/talk.ts.
import { request } from '../data/requests'
import { free, riskSum } from '../data/saturday'
import { message } from '../data/threads'
import type { About, Doc, Id, Message, Moment, State } from '../model'
import { hush, reply } from '../play/talk'
import { answerUnderWay, docsOf, isAnswering, isUnread, pathOf, sendOf, sentBeside, toSend } from '../rules/chat'
import { answerTo, answerToWish, authorOf, documentFor } from '../rules/reply'
import { nextStep, turn, you } from '../rules/runs'
import { add, drop, get, nextId, set } from '../rules/tables'
import { titleOf } from '../rules/words'
import { done, log, refuse, type Command, type Outcome, type Refused } from './command'

/** Why an agent does not answer now. */
function resting(state: State, id: Id): Refused | undefined {
  const agent = get(state, 'agents', id)
  if (agent.live === 0) return refuse('notLive', { name: agent.name })
  if (agent.paused !== null) return refuse('paused', { name: agent.name })
  return state.fleet[0]!.paused !== null ? refuse('fleetPaused') : undefined
}
/** "@Refund clerk ..." hands the conversation to somebody else. */
const handedTo = (state: State, text: string): Id | undefined => state.agents.find(({ name }) => text.toLowerCase().startsWith(`@${name.toLowerCase()}`))?.id

interface Said { text: string; about?: About[] }
/** The document that somebody wants changed. Who is handed the conversation is asked something of their own, unless the document stands with it. */
const wished = (state: State, thread: Id, { text, about = [] }: Said): Doc | undefined => (handedTo(state, text) === undefined || about.some(({ kind }) => kind === 'document') ? documentFor(state, thread, { text, about }) : undefined)
/** A message at a place in the conversation, and the answer to it. */
function say(state: State, thread: Id, after: Id | null, { text, about = [] }: Said, at: Moment): Outcome {
  if (text.trim() === '') return refuse('empty', undefined, 'message')
  if (isAnswering(state, thread)) return refuse('answering')
  const { agent: before, chosen } = get(state, 'threads', thread)
  const agent = handedTo(state, text) ?? before
  const wish = wished(state, thread, { text, about })
  // A document is changed by the one that wrote it, whoever has the conversation now.
  const rests = resting(state, wish === undefined ? agent : authorOf(wish))
  if (rests !== undefined) return rests
  const id = nextId(state, 'messages', 'M-')
  const asked = add(state, 'messages', message({ id, thread, after, from: you(state), at, text: text.trim(), about }))
  return done(answer(set(asked, 'threads', thread, { at, seen: at, agent, chosen: { ...chosen, [after ?? '']: id } }), id, at))
}
/** The answer to a message, or one more try at it after `before`. */
function answer(state: State, id: Id, at: Moment, before?: Message): State {
  const { thread, text, about } = get(state, 'messages', id)
  const wish = wished(state, thread, { text, about })
  const asked = wish !== undefined && before?.opens === wish.id && before.version! > 1 ? before.version! - 1 : undefined
  return reply(state, wish === undefined ? { thread, after: id, by: get(state, 'threads', thread).agent, answer: answerTo(state, thread, { text, about }) } : { thread, after: id, by: authorOf(wish), answer: answerToWish(wish, text, about, asked) }, at)
}
const lastOf = (state: State, thread: Id): Message | undefined => pathOf(state, thread).at(-1)?.message

export const sendMessage: Command<{ thread: Id } & Said> = (state, { thread, ...said }, at) => say(state, thread, lastOf(state, thread)?.id ?? null, said, at)
export const startThread: Command<{ agent: Id } & Said> = (state, { agent, ...said }, at) => {
  const id = nextId(state, 'threads', 'T-')
  const to = handedTo(state, said.text) ?? agent
  const title = titleOf(said.text.replace(/^@[A-Z]\w+( [a-z]+)? /, ''), 60).replace(/[?.!]$/, '')
  return say(add(state, 'threads', { id, title, agent: to, people: [you(state)], at, seen: at, chosen: {}, run: null }), id, null, said, at)
}
/** Ask about it, on the Desk: a conversation of its own about one run; the request stays where it is. */
export const askRun: Command<{ run: Id } & Said> = (state, { run: id, ...said }, at) => {
  const there = state.threads.find((thread) => thread.run === id)
  if (there !== undefined) return sendMessage(state, { thread: there.id, ...said }, at)
  const run = get(state, 'runs', id)
  const thread = nextId(state, 'threads', 'T-')
  return say(add(state, 'threads', { id: thread, title: run.title, agent: run.agent, people: [you(state)], at, seen: at, chosen: {}, run: id }), thread, null, said, at)
}
export const cancelAnswer: Command<{ thread: Id }> = (state, { thread }, at) => (isAnswering(state, thread) ? done(hush(state, thread, at)) : refuse('answered'))

/** Another answer to the same words; the one before stays, one switch away. */
export const retryAnswer: Command<{ message: Id }> = (state, { message: id }, at) => {
  const before = get(state, 'messages', id)
  const { thread, after, from } = before
  if (after === null) return refuse('gone')
  if (isAnswering(state, thread)) return refuse('answering')
  const rests = resting(state, from)
  if (rests !== undefined) return rests
  const { chosen } = get(state, 'threads', thread)
  return done(answer(set(state, 'threads', thread, { chosen: Object.fromEntries(Object.entries(chosen).filter(([each]) => each !== after)) }), after, at, before))
}
/** A message in other words: the conversation goes on from there, and what was said before is one switch away. */
export const editMessage: Command<{ message: Id; text: string }> = (state, { message: id, text }, at) => {
  const { thread, after, about, text: before } = get(state, 'messages', id)
  if (text.trim() === before) return refuse('sameWords', undefined, 'message')
  return say(state, thread, after, { text, about }, at)
}
export const chooseTry: Command<{ message: Id }> = (state, { message: id }) => {
  const { thread, after } = get(state, 'messages', id)
  if (isAnswering(state, thread)) return refuse('answering')
  return done(set(state, 'threads', thread, { chosen: { ...get(state, 'threads', thread).chosen, [after ?? '']: id } }))
}
/** What was wrong with an answer stands in the history of its agent, for whoever looks after it. */
export const rateAnswer: Command<{ message: Id; liked: boolean | null; why?: string }> = (state, { message: id, liked, why }, at) => {
  const rated = set(state, 'messages', id, { liked, why: why?.trim() ?? null })
  if (why === undefined) return done(rated)
  if (why.trim() === '') return refuse('reason', undefined, 'why')
  const { from, after } = get(state, 'messages', id)
  return done(log(rated, at, `Wrong answer to "${titleOf(get(state, 'messages', after!).text, 60)}": ${why.trim()}`, { agent: from }))
}

/** What has come in until now has been read. */
export const readThread: Command<{ thread: Id }> = (state, { thread: id }, at) => done(isUnread(state, get(state, 'threads', id)) ? set(state, 'threads', id, { seen: at }) : state)
export const renameThread: Command<{ thread: Id; title: string }> = (state, { thread, title }) => (title.trim() === '' ? refuse('empty', undefined, 'title') : done(set(state, 'threads', thread, { title: titleOf(title, 90) }), 'renamed'))
export const deleteThread: Command<{ thread: Id }> = (state, { thread: id }) => {
  if (isAnswering(state, id)) return refuse('answering')
  if (docsOf(state, id).some((doc) => sendOf(state, doc.id)?.state === 'pending')) return refuse('sendWaits')
  const { title } = get(state, 'threads', id)
  // Their numbers stay taken: a yes to a document that is gone is no yes to one that is written later.
  const gone = [id, ...docsOf(state, id).map((doc) => doc.id), ...state.messages.filter((each) => each.thread === id).map((each) => each.id)]
  return done(drop(drop(drop(add(state, 'gone', ...gone.map((each) => ({ id: each }))), 'docs', (doc) => doc.thread === id), 'messages', (each) => each.thread === id), 'threads', (thread) => thread.id === id), 'deleted', { title })
}

// ---- documents ----
/** A change to a document, all of it or one passage, in the words of a person: the answer is the next version. */
export const reviseDocument: Command<{ document: Id; wish: string; passage?: string; part?: number }> = (state, { document, wish, passage, part }, at) => {
  if (wish.trim() === '') return refuse('empty', undefined, 'wish')
  return sendMessage(state, { thread: get(state, 'docs', document).thread, text: wish, about: [{ kind: 'document', id: document, ...(passage === undefined ? {} : { passage }), ...(part === undefined ? {} : { part }) }] }, at)
}
/** An older version is the newest again; the ones between stay in the list. */
export const takeVersion: Command<{ document: Id; version: number }> = (state, { document: id, version }, at) => {
  const { versions, thread } = get(state, 'docs', id)
  const old = versions.find(({ n }) => n === version)
  if (old === undefined || old === versions.at(-1)) return refuse('newest')
  if (isAnswering(state, thread)) return refuse('answering')
  return done(set(state, 'docs', id, { versions: [...versions, { n: versions.length + 1, at, by: you(state), markdown: old.markdown, what: `As version ${version}` }] }), 'versionBack', { n: version })
}
/** An answer worth keeping becomes a document of its own. */
export const keepAnswer: Command<{ message: Id }> = (state, { message: id }, at) => {
  const { thread, after, text, from, opens, state: now } = get(state, 'messages', id)
  if (now !== 'done' || opens !== null) return refuse('kept')
  const title = titleOf(get(state, 'messages', after!).text, 60).replace(/[?.!]$/, '')
  const doc = nextId(state, 'docs', 'D-')
  const filed = add(state, 'docs', { id: doc, thread, title, kind: 'text', versions: [{ n: 1, at, by: from, markdown: text.replace(/\s*\[\d+\]/g, ''), what: 'The first one' }] })
  return done(set(filed, 'messages', id, { opens: doc, version: 1 }), 'kept', { title })
}

/** The agent cannot send by itself: sending one version is a request on the Desk, in a run of its own. */
export const requestSend: Command<{ document: Id }> = (state, { document: id }, at) => {
  const doc = get(state, 'docs', id)
  const { thread, kind } = doc
  if (kind !== 'notice') return refuse('noNotice')
  const version = toSend(state, doc)
  const before = sendOf(state, id)
  if (version === undefined) return refuse(before!.state === 'pending' ? 'asked' : 'sentAlready')
  if (answerUnderWay(state, thread) !== undefined) return refuse('answering')
  if (sentBeside(state, id)?.state === 'pending') return refuse('sendElsewhere')
  const content = { version: version.n, text: version.markdown }
  // Nobody has decided yet: the same request asks about the newer words.
  if (before?.state === 'pending' && before.body.kind === 'send') return done(log(set(state, 'requests', before.id, { body: { ...before.body, ...content } }), at, `Version ${version.n} of the notice takes the place of version ${before.body.version}`, { run: before.run }), 'sendReplaced', { n: version.n })
  const agent = authorOf(doc)
  const rests = resting(state, agent)
  if (rests !== undefined) return rests
  const run = nextId(state, 'runs', 'R-')
  const [to, asks] = [riskSum('bookings'), nextId(state, 'requests', 'A-')]
  const started = add(state, 'runs', { id: run, agent, version: get(state, 'agents', agent).live, title: `Notice to ${to} bookings about Saturday`, state: 'working', line: '', progress: null, from: 'person', by: you(state), startedAt: at, since: at, before: [], cost: 0, results: 0, plan: ['Write the notice', 'Ask', 'Send it'].map((text, index) => ({ id: `${run}/${index + 1}`, text, state: index === 0 ? 'done' as const : index === 1 ? 'doing' as const : 'open' as const, ...(text === 'Send it' ? { needed: 'That is what the run is for. Stop ends it.' } : {}) })), files: [], told: null, continues: null })
  const asking = nextStep(started, run, { at, seconds: 2, cents: 3, kind: 'question', doing: 'Asking to send the notice', done: 'Asked to send the notice' })
  const asked = add(asking, 'requests', request({
    id: asks, run, askedAt: at, tool: 'mail', short: `Send a notice to ${to} bookings`, title: `Send the notice about Saturday to ${to} bookings`,
    lead: `${riskSum('guests')} guests of three sailings get it by e-mail and text message. The two other sailings have no place for ${riskSum('cars') - free('cars')} of their ${riskSum('cars')} cars.`, rule: 'It never writes to guests by itself.', did: 'Wrote the notice and took the addresses from the bookings.',
    body: { kind: 'send', thread, document: id, ...content, to: 'Guests of the 10:10, 13:20 and 16:30 on Saturday', count: to },
  }))
  const told = add(asked, 'messages', message({ id: nextId(state, 'messages', 'M-'), thread, after: lastOf(state, thread)!.id, from: agent, at, text: `I have asked for a yes to send it to ${to} bookings.`, request: asks }))
  return done(log(turn(set(told, 'threads', thread, { at, seen: at }), run, 'yours', 'Waits for your yes to send', at), at, `Asked to send a notice to ${to} bookings`, { run, agent }), 'sendAsked')
}
