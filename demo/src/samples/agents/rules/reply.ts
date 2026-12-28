// What an agent answers: something it knows (data/answers.ts), the next version of a document, what is
// known of a run somebody asks about, or that it does not know and who does.
import { answers, questionsAbout, saidOf, type Answer } from '../data/answers'
import type { About, Agent, Doc, Id, Run, State } from '../model'
import { docsOf, pathOf } from './chat'
import { isWorking } from './runs'
import { find, get } from './tables'
import { clock } from './words'
import { revise, soundsLikeAWish } from './revise'

export type Told = Omit<Answer, 'by' | 'words' | 'text' | 'without'> & { text: string; breaks?: string }
interface Asked { text: string; about: About[] }

const matches = (question: string) => ({ words }: Answer): boolean => words.every((each) => each.split('|').some((word) => question.includes(word)))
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
export function answerToWish(document: Doc, wish: string, about: readonly About[]): Told {
  const { n } = document.versions.at(-1)!
  const revised = revise(document, wish, about.find(({ id }) => id === document.id)?.passage)
  const read = `Read version ${n} of "${document.title}"`
  if ('cannot' in revised) return { steps: [read], text: revised.cannot }
  return { steps: [read, `Wrote version ${n + 1}`], text: revised.text, writes: { document: document.id, title: document.title, kind: document.kind, markdown: revised.markdown, what: revised.what } }
}

export function answerTo(state: State, thread: Id, { text: asked, about }: Asked): Told {
  const { agent: id, run: own } = get(state, 'threads', thread)
  const agent = get(state, 'agents', id)
  const question = asked.toLowerCase()
  const known = answers.filter(matches(question))
  const mine = known.find(({ by }) => by.includes(id))
  if (mine !== undefined) return told(state, mine)
  const run = about.find(({ kind }) => kind === 'run')?.id ?? own
  if (run !== null) return aboutRun(state, run, question)
  const other = known.flatMap(({ by }) => by.map((each) => get(state, 'agents', each))).find((each) => each.paused === null)
  if (other !== undefined) return { steps: searched(state, agent), text: `That is not in what I read. ${other.name} knows it.`, next: [`@${other.name} ${asked.replace(/^@\S+( \w+)? /, '')}`] }
  return { steps: searched(state, agent), text: agent.reads.length === 0 ? 'I found nothing about that in my runs of November. This is what I get asked most:' : `I found nothing about that. I read ${list(agent.reads.map((each) => sourceName(state, each)))}. This is what I get asked most:`, next: agent.questions }
}
function told(state: State, { steps, text, cites, gap, opens, writes, next, without }: Answer): Told {
  if (without !== undefined && isBusy(state)) return { steps: steps.slice(0, 1), text: without, cites: cites?.slice(0, 1) ?? [], breaks: 'The booking system does not answer. It is back at 09:46.' }
  return { steps, text: saidOf(text, state), ...(cites ? { cites } : {}), ...(gap === undefined ? {} : { gap }), ...(opens === undefined ? {} : { opens }), ...(writes === undefined ? {} : { writes }), ...(next === undefined ? {} : { next }) }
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
