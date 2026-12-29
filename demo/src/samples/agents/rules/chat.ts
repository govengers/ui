// A conversation as it is read: which of several tries is shown, what the agent is doing, and where a
// quoted sentence stands.
import { sectionAt } from '../data/questionCases'
import type { Cite, Doc, DocVersion, Id, Message, Moment, Request, Source, State, Thread } from '../model'
import { cellsOf, isRow, plainOf } from './documents'
import { isPaused, you } from './runs'
import { find, get } from './tables'
import { addDays, startOfDay } from './time'

/** An answer that is a run of its own stops with that run, wherever somebody stopped it. */
export function stateOf(state: State, message: Message): Message['state'] {
  const stopped = message.state !== 'done' && message.run !== null && get(state, 'runs', message.run).state === 'stopped'
  return stopped ? 'stopped' : message.state
}
const isUnderWay = (state: State, message: Message): boolean => ['thinking', 'writing'].includes(stateOf(state, message))
export const answerUnderWay = (state: State, thread: Id): Message | undefined => state.messages.find((each) => each.thread === thread && isUnderWay(state, each))
export const isAnswering = (state: State, thread: Id): boolean => answerUnderWay(state, thread) !== undefined
/** Since when an answer stands still in the middle: it is a run, and the whole fleet rests. */
export function pausedSince(state: State, message: Message): Moment | undefined {
  const rests = message.run !== null && isUnderWay(state, message) && isPaused(state, get(state, 'runs', message.run))
  return rests ? state.fleet[0]!.paused!.at : undefined
}

/** The last answer broke off: what waits for it goes out only by hand. */
export const hasBroken = (state: State, thread: Id): boolean => pathOf(state, thread).at(-1)?.message.state === 'broken'

export interface Turn { message: Message; /** Everything that follows the same message, the shown one among it. */ tries: Message[] }
/** The conversation as it stands: from the first message on always the chosen try, the newest without a choice. */
export function pathOf(state: State, id: Id): Turn[] {
  const all = state.messages.filter((each) => each.thread === id)
  const chosen = find(state, 'threads', id)?.chosen ?? {}
  const path: Turn[] = []
  for (let after: Id | null = null; ;) {
    const tries = all.filter((each) => each.after === after)
    const message: Message | undefined = tries.find((each) => each.id === chosen[after ?? '']) ?? tries.at(-1)
    if (message === undefined) return path
    path.push({ message, tries })
    after = message.id
  }
}

/** As much of an answer as has come in. */
export const shownOf = ({ text, words }: Pick<Message, 'text' | 'words'>): string => {
  const all = text.split(' ')
  return words >= all.length ? text : all.slice(0, words).join(' ')
}

const doing: Record<string, string> = { Read: 'Reading', Counted: 'Counting', Wrote: 'Writing', Compared: 'Comparing', Searched: 'Searching', Looked: 'Looking', Checked: 'Checking' }
/** A step while it runs, from the sentence that says it afterwards: "Read the forecast" was "Reading the forecast". */
export const doingOf = (step: string): string => step.replace(/^\w+/, (verb) => doing[verb] ?? verb)

// ---- citations ----
/** The sentence of an answer that stands on source `n`, without its marks. */
export function claimOf(text: string, n: number): string | undefined {
  const sentence = text.replace(/\n+/g, ' ').split(/(?<=[.!?](?:\s?\[\d+\])*)\s+/).find((each) => each.includes(`[${n}]`))
  return sentence === undefined ? undefined : plainOf(sentence.replace(/\s*\[\d+\]/g, ''))
}
/** What stands before a quoted passage. Of a table the rows need not follow each other: the first one counts. */
const before = (text: string, quote: string): string => text.slice(0, text.indexOf(quote.split('\n')[0]!))
/** The heading a quoted passage stands under: "4.2 Wind at the quays". */
export function headingOf({ text }: Pick<Source, 'text'>, quote: string): string | undefined {
  return before(text, quote).match(/^#+ (.+)$/gm)?.at(-1)?.replace(/^#+ /, '')
}
/** The section the answer stands on, as the test questions number them: 42 is 4.2 of the manual, 1073 is 7.3 of the terms. */
export function sectionOf(state: State, { cites }: Pick<Message, 'cites'>): number | undefined {
  for (const { source, quote } of cites) {
    const [, chapter, part] = headingOf(get(state, 'sources', source), quote)?.match(/^(\d+)\.(\d) /) ?? []
    if (chapter !== undefined) return sectionAt(source === 'terms', Number(chapter), Number(part))
  }
  return undefined
}
/** A quoted passage as a sentence: the rows of a table say their columns, "Sailing 10:10, Bookings 41". */
export function passageOf({ text }: Pick<Source, 'text'>, quote: string): string {
  if (!isRow(quote)) return quote
  const table = before(text, quote).split('\n')
  const heads = cellsOf(table.filter((line, at) => isRow(line) && !isRow(table[at - 1] ?? '')).at(-1) ?? '')
  return quote.split('\n').map((line) => cellsOf(line).map((cell, at) => (at === 0 ? cell : `${heads[at]!.toLowerCase()} ${cell}`)).join(', ')).join(';\n')
}
export const placeOf = (source: Source, { quote }: Pick<Cite, 'quote'>): string => headingOf(source, quote) ?? source.place

// ---- the list ----
export interface ThreadRow { thread: Thread; unread: boolean; answering: boolean; /** It would answer, but the fleet rests. */ paused: boolean; /** Where the words stand that somebody looks for, when it is not the title or a name. */ passage?: { message: Id; text: string } }
/** Somebody else has written since it was read. */
export function isUnread(state: State, { id, seen }: Thread): boolean {
  const last = pathOf(state, id).at(-1)?.message
  return last !== undefined && last.from !== you(state) && !isUnderWay(state, last) && (last.ended ?? last.at) > seen
}
/** The words somebody looks for, with a little of what stands before them and everything after. */
function around(said: string, words: string): string | undefined {
  const text = said.replace(/ ?\[\d+\]|[*#|]/g, '').replace(/\s+/g, ' ')
  const at = text.toLowerCase().indexOf(words)
  if (at < 0) return undefined
  const from = at < 16 ? 0 : text.lastIndexOf(' ', at - 12) + 1
  return `${from === 0 ? '' : '... '}${text.slice(from, at + words.length + 60)}`
}
export function threadRows(state: State, now: Moment, find_: string): { key: 'today' | 'yesterday' | 'before'; rows: ThreadRow[] }[] {
  const words = find_.trim().toLowerCase()
  const row = (thread: Thread): ThreadRow[] => {
    const known = [thread.title, get(state, 'agents', thread.agent).name, ...thread.people.map((id) => get(state, 'people', id).name)].some((text) => text.toLowerCase().includes(words))
    // Only what can be read there: the tries that are shown, as far as they have come.
    const passage = known ? undefined : pathOf(state, thread.id).flatMap(({ message }) => { const text = around(shownOf(message), words); return text === undefined ? [] : [{ message: message.id, text }] })[0]
    const underWay = answerUnderWay(state, thread.id)
    return known || passage !== undefined ? [{ thread, unread: isUnread(state, thread), answering: underWay !== undefined, paused: underWay !== undefined && pausedSince(state, underWay) !== undefined, ...(passage === undefined ? {} : { passage }) }] : []
  }
  const [today, yesterday] = [startOfDay(now), addDays(startOfDay(now), -1)]
  const rows = [...state.threads].sort((left, right) => right.at - left.at).flatMap(row)
  const groups = [
    { key: 'today' as const, rows: rows.filter(({ thread }) => thread.at >= today) },
    { key: 'yesterday' as const, rows: rows.filter(({ thread }) => thread.at < today && thread.at >= yesterday) },
    { key: 'before' as const, rows: rows.filter(({ thread }) => thread.at < yesterday) },
  ]
  return groups.filter((group) => group.rows.length > 0)
}

// ---- documents ----
export const docsOf = (state: State, thread: Id): Doc[] => state.docs.filter((doc) => doc.thread === thread)
/** The last request to send a document, whatever has become of it. */
export const sendOf = (state: State, document: Id): Request | undefined => state.requests.filter(({ body }) => body.kind === 'send' && body.document === document).at(-1)
/** Another notice to the same guests, written in another conversation, that waits for a yes or has got one. */
export const sentBeside = (state: State, document: Id): Request | undefined => state.requests.filter(({ body, state: now }) => body.kind === 'send' && body.document !== document && (now === 'pending' || now === 'approved')).at(-1)
/** The version somebody would be asked about now: the newest of a notice, unless that is what waits or what was sent. */
export function toSend(state: State, { id, kind, versions }: Doc): DocVersion | undefined {
  const last = sendOf(state, id)
  const newest = versions.at(-1)!
  const same = last?.body.kind === 'send' && last.body.version === newest.n
  return kind !== 'notice' || (same && last.state !== 'declined') ? undefined : newest
}
/** Whether somebody else began it: then it can be read, and asked again in a conversation of one's own. */
export const isMine = (state: State, thread: Thread): boolean => thread.people.includes(you(state))
