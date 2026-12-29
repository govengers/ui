// Search over everything you can read: messages, files, people, channels.
import type { Channel, FileItem, Id, Message, Moment, Person, State } from '../types'
import { filesOfMessage, findFiles, replacedBy, type FileFilters } from './files'
import { byTime, isChannel, isMine, nameOf } from './places'
import { allows, fold, hasWord, holds, mentioned, sentencesOf } from './text'

export interface Filters {
  /** Conversations. */
  in?: readonly Id[] | undefined
  /** People. */
  from?: readonly Id[] | undefined
  has?: readonly HasKind[] | undefined
  since?: Moment | undefined
  until?: Moment | undefined
  /** The same, ruled out. */
  except?: { in?: readonly Id[] | undefined; from?: readonly Id[] | undefined; has?: readonly HasKind[] | undefined } | undefined
}
/** What a message may bring along; `mention` is your own name in it. */
export const hasKinds = ['file', 'decision', 'reaction', 'mention'] as const
export type HasKind = (typeof hasKinds)[number]
export type FilterName = 'in' | 'from' | 'has' | 'time'
export interface Results { messages: Message[]; files: FileItem[]; people: Person[]; channels: Channel[] }

/** The name somebody gave the thread that begins with it. */
const nameGiven = (state: State, { id }: Message): string => state.threads[id]?.title ?? ''
/** Everything a message says: its text, a question with its values, the notes of a talk, the name of its thread. */
export const spoken = (state: State, message: Message): string => {
  const { text, decision, call } = message
  return [text, decision && [decision.title, ...decision.values.map(({ value }) => value)].join(' '), call?.notes, nameGiven(state, message)].filter(Boolean).join(' ')
}

/** Something is asked: a word, or at least one filter. */
export const narrows = (query: string, { in: places, from, has, since, until, except }: Filters = {}): boolean =>
  query.trim() !== '' || since !== undefined || until !== undefined || [places, from, has, except?.in, except?.from, except?.has].some((each) => (each?.length ?? 0) > 0)

const names = (state: State, message: Message): boolean => message.from !== state.me && mentioned(message.text, Object.values(state.people)).includes(state.me)
const hasOf = (state: State, message: Message): HasKind[] => hasKinds.filter((kind) => ({
  file: () => filesOfMessage(message).length > 0, decision: () => message.decision !== undefined, reaction: () => (message.reactions?.length ?? 0) > 0, mention: () => names(state, message),
})[kind]())

/** How well it fits: the words as they were typed, then as whole words, then in what was written before the lines of a question. */
const fitOf = (state: State, message: Message, query: string): number =>
  (fold(message.text).includes(fold(query.trim())) ? 4 : 0) + (query.trim().split(/\s+/).every((word) => hasWord(spoken(state, message), word)) ? 2 : 0) + (holds(query, message.text) ? 1 : 0)

/** The messages you may read that fit, the newest first; without words everything the filters leave. */
export function searchMessages(state: State, query = '', filters: Filters = {}, order: 'newest' | 'best' = 'newest'): Message[] {
  const { in: places, from, has, since, until, except } = filters
  const found = Object.values(state.messages).filter((message) =>
    message.deletedAt === undefined && state.conversations[message.in]?.workspace === state.workspace && isMine(state, message.in)
    && (query.trim() === '' || holds(query, spoken(state, message)))
    && allows([message.in], places, except?.in) && allows([message.from], from, except?.from)
    && (since === undefined || message.at >= since) && (until === undefined || message.at <= until)
    && ((!has?.length && !except?.has?.length) || allows(hasOf(state, message), has, except?.has))).sort((one, other) => -byTime(one, other))
  return order === 'newest' || query.trim() === '' ? found : found.sort((one, other) => fitOf(state, other, query) - fitOf(state, one, query))
}

/** Messages that name you, the newest first. */
export const naming = (state: State): Message[] => searchMessages(state, '', { has: ['mention'] })

/** The rows of the tables in a text, each with its cells side by side: "Standard, Tue 26.01., 1,335.00 EUR". */
const rowsIn = (text: string): string[] => text.split('\n').filter((line) => line.trimStart().startsWith('|')).map((line) => line.replace(/[*_`]/g, '').split('|').map((cell) => cell.trim()).filter(Boolean).join(', '))

/** Where the words stand in it: the sentence, the row of a table, the line of a question, or the name of its thread. */
export function passageOf(state: State, message: Message, query: string): string {
  const { text, decision, call } = message
  const given = nameGiven(state, message)
  const sentences = sentencesOf([text, call?.notes ?? ''].join(' '))
  const line = decision?.values.map(({ value }) => `${decision.title}: ${value}`).find((each) => holds(query, each)) ?? decision?.title
  return sentences.find((sentence) => holds(query, sentence)) ?? rowsIn(text).find((row) => holds(query, row)) ?? (given !== '' && holds(query, given) ? given : undefined) ?? line ?? sentences[0] ?? ''
}

/** Those that are called so before those that were sent by somebody of that name or show it, valid ones before those that were replaced, then the newest. */
export function searchFiles(state: State, query: string, filters: Omit<FileFilters, 'text'> = {}): FileItem[] {
  const rank = ({ id, name }: FileItem): number => (query.trim() === '' || holds(query, name) ? 0 : 2) + (replacedBy(state, id) === undefined ? 0 : 1)
  return findFiles(state, { ...filters, text: query }).sort((one, other) => rank(one) - rank(other))
}

/** Colleagues: nobody looks for themselves. */
export const searchPeople = (state: State, query: string): Person[] => peopleOf(state).filter((person) => person.id !== state.me && holds(query, person.name, person.role))

/** Channels you may open, by name first, then by purpose. */
export function searchChannels(state: State, query: string): Channel[] {
  const all = Object.values(state.conversations).filter((each): each is Channel => isChannel(each) && each.workspace === state.workspace && (!each.private || isMine(state, each.id)))
  return all.filter((channel) => holds(query, channel.name, channel.purpose)).sort((one, other) => Number(holds(query, other.name)) - Number(holds(query, one.name)))
}

export const search = (state: State, query: string, filters?: Filters): Results => ({
  messages: searchMessages(state, query, filters), files: searchFiles(state, query), people: searchPeople(state, query), channels: searchChannels(state, query),
})

/** The people of the workspace on screen: everybody who is in one of its channels, apps left out. */
export function peopleOf(state: State): Person[] {
  const ids = new Set(Object.values(state.conversations).flatMap((each) => (isChannel(each) && each.workspace === state.workspace ? each.members : [])))
  return Object.values(state.people).filter((person) => ids.has(person.id) && person.app !== true).sort((one, other) => one.name.localeCompare(other.name))
}

/** Nothing found: the one filter without which the most would be, and how many. */
export function costliestFilter(state: State, query: string, filters: Filters): { filter: FilterName; found: number } | undefined {
  const leave = (name: 'in' | 'from' | 'has'): Filters => ({ ...filters, [name]: undefined, except: { ...filters.except, [name]: undefined } })
  const without: [FilterName, Filters][] = [
    ['in', leave('in')], ['from', leave('from')], ['has', leave('has')], ['time', { ...filters, since: undefined, until: undefined }],
  ]
  const [best] = without.map(([filter, rest]) => ({ filter, found: searchMessages(state, query, rest).length })).filter(({ found }) => found > 0).sort((one, other) => other.found - one.found)
  return best
}

/** Nothing holds all of the words: what each of them finds by itself. */
export function eachWord(state: State, query: string, filters: Filters): { word: string; found: number }[] {
  const words = [...new Set(query.trim().split(/\s+/))]
  return words.length < 2 ? [] : words.map((word) => ({ word, found: searchMessages(state, word, filters).length })).filter(({ found }) => found > 0)
}

/** The messages around one, `count` on each side, as they stand at its place. */
export function around(messages: readonly Message[], id: Id, count = 2): Message[] {
  const at = messages.findIndex((message) => message.id === id)
  return at < 0 ? [] : messages.slice(Math.max(0, at - count), at + count + 1)
}

/** What a conversation is called in a line: "#drawings", "Seun Adeyi". */
export const labelOf = (state: State, conversation: Id): string => (state.conversations[conversation]?.kind === 'channel' ? '#' : '') + nameOf(state, conversation)
