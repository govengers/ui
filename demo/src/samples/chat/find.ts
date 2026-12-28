// The groups of the search over everything (Ctrl K), read from the state: no server is asked.
import type { PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import { postedIn, replacedBy, revisionOf } from './derive/files'
import { labelOf, searchFiles, searchMessages, searchPeople } from './derive/search'
import { mine } from './derive/places'
import { sentencesOf } from './derive/text'
import { state } from './state'
import type { Place } from './types'
import type { Words } from './words'

export type Found = 'conversations' | 'people' | 'files' | 'messages'

/** The groups in the order they stand. `t` is vue-i18n's. */
export function findGroups(t: (key: string, named?: Record<string, unknown>) => string, words: Words): PaletteGroup[] {
  const group = (key: Found, find: (text: string) => PaletteResult[]): PaletteGroup => ({ key, label: t(`chat.search.${key}`), search: async (_, text) => find(text).slice(0, key === 'messages' ? 6 : 4) })
  const holds = (text: string, label: string): boolean => text.toLowerCase().split(/\s+/).every((word) => label.toLowerCase().includes(word.replace(/^[#@]/, '')))
  return [
    group('conversations', (text) => mine(state).filter(({ id }) => holds(text, labelOf(state, id))).map((each) => ({ id: each.id, label: labelOf(state, each.id), hint: each.kind === 'channel' ? each.purpose : undefined }))),
    group('people', (text) => searchPeople(state, text).filter(({ id }) => id !== state.me).map((person) => ({ id: person.id, label: person.name, hint: person.role }))),
    group('files', (text) => searchFiles(state, text).map((file) => {
      const newer = replacedBy(state, file.id)
      const valid = newer === undefined ? (file.replaces === undefined ? undefined : t('chat.search.valid')) : t('chat.search.replaced', { revision: revisionOf(newer) ?? '' })
      return { id: file.id, label: file.name, hint: [words.who(file.from), words.when(file.at), valid].filter(Boolean).join(', ') }
    })),
    group('messages', (text) => searchMessages(state, text).map((message) => ({ id: message.id, label: sentencesOf(message.text).find((sentence) => holds(text, sentence)) ?? sentencesOf(message.text)[0] ?? '', hint: `${words.short(message.from)}, ${words.where(message.in)}, ${words.when(message.at)}` }))),
  ]
}

/** Where a result stands: the conversation it opens in, and the message to show there. */
export function placeFound(group: Found, id: string): { place: Place; message?: string } | undefined {
  if (group === 'conversations') return { place: { conversation: id } }
  if (group === 'people') return undefined // openDirect answers with the conversation.
  const message = group === 'files' ? postedIn(state, id).at(-1) : state.messages[id]
  if (message === undefined) return undefined
  return { place: { conversation: message.in, ...(message.thread === undefined ? {} : { thread: message.thread }) }, message: message.id }
}

