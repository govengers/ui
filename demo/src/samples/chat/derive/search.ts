// Search over everything you can read: messages, files, people, channels.
import type { Channel, FileItem, Id, Message, Moment, Person, State } from '../types'
import { filesOf, replacedBy } from './files'
import { byTime, isChannel, isMine, nameOf } from './places'
import { sentencesOf } from './text'

export interface Filters {
  /** Conversations. */
  in?: readonly Id[] | undefined
  /** People. */
  from?: readonly Id[] | undefined
  has?: readonly ('file' | 'decision' | 'reaction')[] | undefined
  since?: Moment | undefined
  until?: Moment | undefined
}
export type FilterName = 'in' | 'from' | 'has' | 'time'
export interface Results { messages: Message[]; files: FileItem[]; people: Person[]; channels: Channel[] }

const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
/** Every word of the query stands somewhere in the text; `-` and `_` part words in file names. */
export function holds(query: string, ...texts: readonly (string | undefined)[]): boolean {
  const text = fold(texts.filter(Boolean).join(' ')).replace(/[-_]/g, ' ')
  const words = fold(query).replace(/[-_#@]/g, ' ').split(/\s+/).filter(Boolean)
  return words.length > 0 && words.every((word) => text.includes(word))
}
/** Everything a message says: its text, a question with its values, the notes of a talk. */
export const spoken = ({ text, decision, call }: Message): string => [text, decision && [decision.title, ...decision.values.map(({ value }) => value)].join(' '), call?.notes].filter(Boolean).join(' ')

export function searchMessages(state: State, query: string, filters: Filters = {}): Message[] {
  const { has, since, until } = filters
  return Object.values(state.messages).filter((message) =>
    message.deletedAt === undefined && state.conversations[message.in]?.workspace === state.workspace && isMine(state, message.in)
    && (!filters.in?.length || filters.in.includes(message.in)) && (!filters.from?.length || filters.from.includes(message.from))
    && (since === undefined || message.at >= since) && (until === undefined || message.at <= until)
    && (!has?.length || has.every((kind) => (kind === 'file' ? (message.files?.length ?? 0) > 0 : kind === 'decision' ? message.decision !== undefined : (message.reactions?.length ?? 0) > 0)))
    && holds(query, spoken(message))).sort((one, other) => -byTime(one, other))
}

/** Where the words stand in it: the sentence, or the line of a question. */
export function passageOf({ text, decision }: Message, query: string): string {
  const sentences = sentencesOf(text)
  const line = decision?.values.map(({ value }) => `${decision.title}: ${value}`).find((each) => holds(query, each)) ?? decision?.title
  return sentences.find((sentence) => holds(query, sentence)) ?? line ?? sentences[0] ?? ''
}

/** Valid files before those that were replaced, then the newest. */
export const searchFiles = (state: State, query: string): FileItem[] =>
  filesOf(state).filter((file) => holds(query, file.name, state.people[file.from]?.name)).sort((one, other) => Number(replacedBy(state, one.id) !== undefined) - Number(replacedBy(state, other.id) !== undefined))

export const searchPeople = (state: State, query: string): Person[] => peopleOf(state).filter((person) => holds(query, person.name, person.role))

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
  const without: [FilterName, Filters][] = [
    ['in', { ...filters, in: undefined }], ['from', { ...filters, from: undefined }], ['has', { ...filters, has: undefined }], ['time', { ...filters, since: undefined, until: undefined }],
  ]
  const [best] = without.map(([filter, rest]) => ({ filter, found: searchMessages(state, query, rest).length })).filter(({ found }) => found > 0).sort((one, other) => other.found - one.found)
  return best
}

/** The messages around one, `count` on each side, as they stand at its place. */
export function around(messages: readonly Message[], id: Id, count = 2): Message[] {
  const at = messages.findIndex((message) => message.id === id)
  return at < 0 ? [] : messages.slice(Math.max(0, at - count), at + count + 1)
}

/** What a conversation is called in a line: "#drawings", "Seun Adeyi". */
export const labelOf = (state: State, conversation: Id): string => (state.conversations[conversation]?.kind === 'channel' ? '#' : '') + nameOf(state, conversation)
