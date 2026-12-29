// What an agent answers: something it knows (data/answers.ts), the next version of a document, what is
// known of a run somebody asks about, or that it does not know and who does.
import { answers, questionsAbout, saidOf, type Answer } from '../data/answers'
import { docs } from '../data/threads'
import type { About, Agent, Doc, Id, Run, Source, State, Writing } from '../model'
import { docsOf, passageOf, pathOf } from './chat'
import { cellsOf, isRow, isRule } from './documents'
import { isWorking } from './runs'
import { find, get } from './tables'
import { clock } from './words'
import { revise, soundsLikeAWish } from './revise'

export type Told = Omit<Answer, 'by' | 'words' | 'text' | 'without' | 'meanwhile'> & { text: string; breaks?: string; /** Of the document it opens, when it is not the newest. */ version?: number }
interface Asked { text: string; about: About[] }

const has = (question: string, words: string): boolean => words.split('|').some((word) => question.includes(word))
const matches = (question: string) => ({ words }: Answer): boolean => words.every((each) => has(question, each))
const list = (all: readonly string[]): string => all.join(', ').replace(/, ([^,]*)$/, ' and $1')
/** The booking system is busy until its cue has come. */
const isBusy = (state: State): boolean => state.cues.some((cue) => cue.kind === 'bookingSystem')

/** The document a message is about: the one it names, or the last one shown when it sounds like a wish. */
export function documentFor(state: State, thread: Id, { text, about }: Asked): Doc | undefined {
  const named = about.find(({ kind }) => kind === 'document')
  if (named !== undefined) return find(state, 'docs', named.id)
  const opened = pathOf(state, thread).filter(({ message }) => message.opens !== null).at(-1)?.message.opens
  return soundsLikeAWish(text) && docsOf(state, thread).length > 0 ? find(state, 'docs', opened) : undefined
}
/** Who has written it: its first version came from an agent. */
export const authorOf = ({ versions }: Doc): Id => versions[0]!.by
/** `n`: the version it was asked of. One more try at a wish begins where the first one began, not with what came of it. */
export function answerToWish(document: Doc, wish: string, about: readonly About[], n = document.versions.length): Told {
  const { passage, part } = about.find(({ id }) => id === document.id) ?? {}
  const revised = revise({ kind: document.kind, versions: document.versions.slice(0, n) }, wish, passage, part)
  const read = `Read version ${n} of "${document.title}"`
  if ('cannot' in revised) return { steps: [read], text: revised.cannot }
  if (document.versions[n]?.markdown === revised.markdown) return { steps: [read], text: revised.text, opens: document.id, version: n + 1 }
  return { steps: [read, `Wrote version ${n + 1}`], text: revised.text, writes: { document: document.id, title: document.title, kind: document.kind, markdown: revised.markdown, what: revised.what } }
}

export function answerTo(state: State, thread: Id, { text: asked, about }: Asked): Told {
  const { agent: id, run: own } = get(state, 'threads', thread)
  const agent = get(state, 'agents', id)
  const question = asked.toLowerCase()
  const known = answers.filter(matches(question))
  const beside = about.find(({ kind }) => kind === 'source')?.id
  const mine = known.find(({ by, cites = [] }) => by.includes(id) && (beside === undefined || cites.some(({ source }) => source === beside)))
  if (mine !== undefined) return told(state, thread, mine)
  if (beside !== undefined) return lookedUp(state, get(state, 'sources', beside), question)
  const run = about.find(({ kind }) => kind === 'run')?.id ?? own
  if (run !== null) return aboutRun(state, run, question)
  const other = known.filter(({ sure }) => sure === undefined || has(question, sure)).flatMap(({ by }) => by.map((each) => get(state, 'agents', each))).find((each) => each.paused === null)
  if (other !== undefined) return { steps: searched(state, agent), text: `That is not in what I read. ${other.name} knows it.`, next: [`@${other.name} ${asked.replace(/^@\S+( \w+)? /, '')}`] }
  return { steps: searched(state, agent), text: agent.reads.length === 0 ? 'I found nothing about that in my runs of November. This is what I get asked most:' : `I found nothing about that. I read ${list(agent.reads.map((each) => sourceName(state, each)))}. This is what I get asked most:`, next: agent.questions }
}
/** What comes of a task: what it knows about it, as in a conversation, or that it found nothing. */
export function answerToTask(state: State, agent: Agent, task: string): { looked: string; text: string; isFound: boolean } {
  const known = answers.filter(matches(task.toLowerCase())).find(({ by }) => by.includes(agent.id))
  if (known === undefined) return { looked: `${searched(state, agent).join('. ')}.`, text: `Nothing I ${agent.reads.length === 0 ? 'did in November' : 'read'} says how. Tell me more in a conversation, or ask whoever looks after me.`, isFound: false }
  const [looked, text] = known.without !== undefined && isBusy(state) ? [known.steps.slice(0, 1), known.without] : [known.steps, saidOf(known.text, state)]
  // A document belongs to a conversation.
  const beside = known.opens !== undefined || known.writes !== undefined ? '\n\nAsk me in a conversation, there I write the document along with it.' : ''
  return { looked: `${looked.join('. ')}.`, text: text.replace(/\s*\[\d+\]/g, '') + beside, isFound: true }
}
const noBookings = 'The booking system does not answer. It is back at 09:46.'
function told(state: State, thread: Id, { meanwhile, ...answer }: Answer): Told {
  const { steps, text, cites, opens, writes, next, without } = meanwhile !== undefined && isBusy(state) ? { ...answer, ...meanwhile } : answer
  if (without !== undefined && isBusy(state)) return { steps: steps.slice(0, 1), text: without, cites: cites?.slice(0, 1) ?? [], breaks: noBookings }
  const document = opens === undefined ? undefined : find(state, 'docs', opens)?.thread === thread ? { opens } : { writes: anew(opens) }
  return { steps: document?.writes === undefined ? steps : [...steps, 'Wrote the table'], text: saidOf(text, state), ...(cites ? { cites } : {}), ...document, ...(writes === undefined ? {} : { writes }), ...(next === undefined ? {} : { next }) }
}
/** What a source says that somebody has put beside the question: the rows it names, else the sentence that has most of its words. */
function lookedUp(state: State, source: Source, question: string): Told {
  const steps = [`Read ${sourceName(state, source.id)}`]
  if (source.live && isBusy(state)) return { steps, text: `I cannot read ${sourceName(state, source.id)} now.`, breaks: noBookings }
  const lines = source.text.split('\n')
  const rows = lines.filter((line, at) => isRow(line) && !isRule(line) && !isRule(lines[at + 1] ?? '') && question.includes(cellsOf(line)[0]!.toLowerCase()))
  const words = new Set(question.match(/[\p{L}\d:]{4,}/gu))
  const shared = (sentence: string): number => [...words].filter((word) => sentence.toLowerCase().includes(word)).length
  const [best = ''] = lines.filter((line) => !isRow(line) && !line.startsWith('#')).flatMap((line) => line.split(/(?<=[.!?])\s+/)).sort((left, right) => shared(right) - shared(left))
  const quote = rows.length > 0 ? rows.join('\n') : shared(best) > 1 ? best : undefined
  if (quote === undefined) return { steps, text: `${sourceName(state, source.id).replace(/^t/, 'T')} says nothing about that.` }
  return { steps, text: `${passageOf(source, quote).replace(/\.$/, '')} [1].`, cites: [{ n: 1, source: source.id, quote }] }
}
/** A document belongs to one conversation, and may be deleted with it: in every other one the agent writes it again. */
function anew(id: Id): Writing {
  const { title, kind, versions } = docs.find((doc) => doc.id === id)!
  return { document: null, title, kind, markdown: versions[0]!.markdown, what: versions[0]!.what }
}
const searched = (state: State, { reads }: Agent): string[] => (reads.length === 0 ? ['Looked through my runs of November'] : reads.slice(0, 3).map((each) => `Searched ${sourceName(state, each)}`))
const sourceName = (state: State, id: Id): string => { const { name } = get(state, 'sources', id); return `the ${name.charAt(0).toLowerCase()}${name.slice(1)}` }
/** Ready to press beside a run: what is worth asking about it, or how far it is. */
export const questionsOf = (run: Run): string[] => [...(questionsAbout[run.id] ?? []), isWorking(run) ? 'How far is it?' : 'What did you do?'].slice(0, 2)

const aboutItsWork = /how far|so far|what (did|do|are) you|what have you/
function aboutRun(state: State, id: Id, question: string): Told {
  const run = get(state, 'runs', id)
  const line = `${run.line.charAt(0).toLowerCase()}${run.line.slice(1)}${run.progress === null ? '' : `, ${run.progress.done} of ${run.progress.of}`}`
  const steps = [`Looked through the steps of ${id}`]
  if (aboutItsWork.test(question)) {
    const taken = state.steps.filter((step) => step.run === id && step.kind === 'action' && step.state === 'done').slice(-5)
    return { steps, text: `${taken.map((step) => `- ${clock(step.at)} ${step.done}`).join('\n')}\n\nWhere it stands: ${line}.` }
  }
  const did = state.requests.filter((request) => request.run === id).at(-1)?.did
  return { steps, text: `Nothing I read for this says so. ${did === undefined ? `Where it stands: ${line}.` : `What I did: ${did}`}` }
}
