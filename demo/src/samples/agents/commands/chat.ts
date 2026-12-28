// The conversations: a question, its answer, the documents an agent writes, and what it may only ask for.
import { answers, notice, otherwise, type Answer } from '../data/answers'
import { request } from '../data/requests'
import { message, riskSum } from '../data/threads'
import type { Id, Message, Moment, State, Thread } from '../model'
import { plan as cue } from '../play/cues'
import { nextStep, turn, you } from '../rules/runs'
import { add, drop, find, get, nextId, set } from '../rules/tables'
import { second } from '../rules/time'
import { done, log, refuse, type Command, type Outcome } from './command'

/** The answer whose words all occur in the question; `a|b` is either. */
export function answerFor(question: string, or: Answer = otherwise): Answer {
  const text = question.toLowerCase()
  return answers.find(({ words }) => words.every((each) => each.split('|').some((word) => text.includes(word)))) ?? or
}

export const threadOf = (state: State, id: Id): { thread: Thread; messages: Message[] } => ({ thread: get(state, 'threads', id), messages: state.messages.filter((each) => each.thread === id) })
export const isAnswering = (state: State, thread: Id): boolean => state.messages.some((each) => each.thread === thread && (each.state === 'thinking' || each.state === 'writing'))

function answer(state: State, thread: Id, question: string, at: Moment, or?: Answer): State {
  const { agent } = get(state, 'threads', thread)
  const { text, steps, cites = [], opens, next = [] } = answerFor(question, or)
  const id = nextId(state, 'messages', 'M-')
  const document = opens === 'notice' ? writeNotice(state, thread, agent, at) : { state, id: opens ?? null }
  const thinking = add(document.state, 'messages', message({ id, thread, from: agent, at, text, steps, cites, next, opens: document.id, state: 'thinking', words: 0 }))
  // Two to four seconds of reading, the longer the more it reads.
  return cue(thinking, at + (1.4 + 0.8 * steps.length) * second, 'write', null, { message: id })
}
function writeNotice(state: State, thread: Id, by: Id, at: Moment): { state: State; id: Id } {
  const there = state.docs.find((doc) => doc.thread === thread && doc.title === notice.title)
  if (there !== undefined) return { state, id: there.id }
  const id = nextId(state, 'docs', 'D-')
  return { state: add(state, 'docs', { id, thread, title: notice.title, versions: [{ n: 1, at, by, markdown: notice.markdown }] }), id }
}

export const sendMessage: Command<{ thread: Id; text: string }> = (state, { thread, text }, at) => send(state, thread, text, at)
function send(state: State, thread: Id, text: string, at: Moment, or?: Answer): Outcome {
  if (text.trim() === '') return refuse('empty', undefined, 'message')
  if (isAnswering(state, thread)) return refuse('answering')
  const asked = add(state, 'messages', message({ id: nextId(state, 'messages', 'M-'), thread, from: you(state), at, text: text.trim() }))
  return done(answer(set(asked, 'threads', thread, { at }), thread, text, at, or))
}
export const startThread: Command<{ agent: Id; text: string }> = (state, { agent, text }, at) => {
  if (text.trim() === '') return refuse('empty', undefined, 'message')
  const id = nextId(state, 'threads', 'T-')
  const title = text.trim().replace(/[?.!]$/, '').slice(0, 60)
  return sendMessage(add(state, 'threads', { id, title, agent, people: [you(state)], at }), { thread: id, text }, at)
}
/** Ask about it, on the Desk: a conversation of its own about one run; the request stays where it is. */
export const askRun: Command<{ run: Id; text: string }> = (state, { run: id, text }, at) => {
  const run = get(state, 'runs', id)
  const title = `About ${run.title}`
  const did = state.requests.filter((request) => request.run === id).at(-1)?.did ?? run.line
  const or: Answer = { words: [], steps: ['Looked through what it read for this run'], text: `Nothing I read for this says so. What I did: ${did}` }
  const there = state.threads.find((thread) => thread.title === title)
  if (there !== undefined) return send(state, there.id, text, at, or)
  const thread = nextId(state, 'threads', 'T-')
  return send(add(state, 'threads', { id: thread, title, agent: run.agent, people: [you(state)], at }), thread, text, at, or)
}
export const cancelAnswer: Command<{ thread: Id }> = (state, { thread }) => {
  const running = state.messages.find((each) => each.thread === thread && (each.state === 'thinking' || each.state === 'writing'))
  if (running === undefined) return refuse('answered')
  const stopped = set(state, 'messages', running.id, { state: 'stopped' })
  return done(drop(stopped, 'cues', (each) => each.given['message'] === running.id))
}
/** Your last message in other words: the answer to it goes, a new one comes. */
export const editMessage: Command<{ message: Id; text: string }> = (state, { message: id, text }, at) => {
  if (text.trim() === '') return refuse('empty', undefined, 'message')
  const before = get(state, 'messages', id)
  const place = state.messages.indexOf(before)
  const kept = drop(state, 'messages', (each) => each.thread === before.thread && state.messages.indexOf(each) >= place)
  return sendMessage(kept, { thread: before.thread, text }, at)
}
export const rateAnswer: Command<{ message: Id; liked: boolean | null }> = (state, { message: id, liked }) => done(set(state, 'messages', id, { liked }))

/** A new version of a document: shorter, or with what was asked for at a passage. */
export const reviseDocument: Command<{ document: Id; wish: string }> = (state, { document: id, wish }, at) => {
  if (wish.trim() === '') return refuse('empty', undefined, 'wish')
  const document = get(state, 'docs', id)
  const last = document.versions.at(-1)!
  const { agent } = get(state, 'threads', document.thread)
  const shorter = document.title === notice.title && last.markdown !== notice.short
  const markdown = shorter ? notice.short : `${last.markdown}\n\n*${wish.trim()}*`
  const next = set(state, 'docs', id, { versions: [...document.versions, { n: last.n + 1, at, by: agent, markdown }] })
  const asked = add(next, 'messages', message({ id: nextId(next, 'messages', 'M-'), thread: document.thread, from: you(state), at, text: wish.trim() }))
  return done(add(asked, 'messages', message({ id: nextId(asked, 'messages', 'M-'), thread: document.thread, from: agent, at: at + 1, opens: id, text: shorter ? `Version ${last.n + 1} says the same in half the words.` : `Version ${last.n + 1} has it as a note at the end.` })))
}
/** The agent cannot send by itself: sending is a request on the Desk, in a run of its own. */
export const requestSend: Command<{ document: Id }> = (state, { document: id }, at) => {
  const document = get(state, 'docs', id)
  if (state.requests.some(({ body, state: now }) => body.kind === 'send' && body.document === id && now === 'pending')) return refuse('asked')
  const { agent } = get(state, 'threads', document.thread)
  const run = nextId(state, 'runs', 'R-')
  const to = riskSum('bookings')
  const title = `Notice to ${to} bookings about Saturday`
  const started = add(state, 'runs', { id: run, agent, version: get(state, 'agents', agent).live, title, state: 'working', line: '', progress: null, from: 'person', by: you(state), startedAt: at, since: at, before: [], cost: 0, results: 0, plan: ['Write the notice', 'Ask', 'Send it'].map((text, index) => ({ id: `${run}/${index + 1}`, text, state: index === 0 ? 'done' as const : index === 1 ? 'doing' as const : 'open' as const })), files: [], told: null, continues: null })
  const asking = nextStep(started, run, { at, seconds: 2, cents: 3, kind: 'question', doing: 'Asking to send the notice', done: 'Asked to send the notice' })
  const asked = add(asking, 'requests', request({
    id: nextId(state, 'requests', 'A-'), run, askedAt: at, tool: 'mail', short: `Send a notice to ${to} bookings`, title: `Send the notice about Saturday to ${to} bookings`,
    lead: `${riskSum('guests')} guests of three sailings get it by e-mail and text message.`, rule: 'It never writes to guests by itself.', did: 'Wrote the notice in English and German and took the addresses from the bookings.',
    body: { kind: 'send', thread: document.thread, document: id, to: 'Guests of the 10:10, 13:20 and 16:30 on Saturday', count: to },
  }))
  return done(log(turn(asked, run, 'yours', 'Waits for your yes to send', at), at, `Asked to send a notice to ${to} bookings`, { run, agent }), 'sendAsked')
}
export const threadExists = (state: State, id: Id): boolean => find(state, 'threads', id) !== undefined
