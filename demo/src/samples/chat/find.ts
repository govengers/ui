// The groups of the search over everything (Ctrl K), read from the state: no server is asked.
import type { PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import { postedIn, replacedBy, revisionOf } from './derive/files'
import { labelOf, passageOf, searchFiles, searchMessages, searchPeople } from './derive/search'
import { roomsOf } from './derive/channels'
import { directWith, isMine, mine, personIn } from './derive/places'
import { fold, holds } from './derive/text'
import { state } from './state'
import type { Channel, Id, Place } from './types'
import type { Words } from './words'

export type Found = 'conversations' | 'people' | 'files' | 'messages' | 'all'

/** Open channels one is not in: read before one joins. */
const others = (): Channel[] => roomsOf(state).filter(({ joined, channel }) => !joined && channel.archivedAt === undefined).map(({ channel }) => channel)

/** What begins with the text first: "se" means Seun before harbour-museum. */
function begunBy(text: string, results: PaletteResult[]): PaletteResult[] {
  const begins = ({ label }: PaletteResult): boolean => fold(label).split(/[^\p{L}\d]+/u).some((word) => word.startsWith(fold(text.replace(/^[#@]/, '').trim())))
  return [...results.filter(begins), ...results.filter((result) => !begins(result))]
}

/** The query of the search view: these words, in one conversation or everywhere. */
const queryOf = (q: string, place?: Id): string => new URLSearchParams({ q, ...(place === undefined ? {} : { in: place }) }).toString()

/** The groups in the order they stand. `t` is vue-i18n's, `here` the conversation on the screen. */
export function findGroups(t: (key: string, named?: Record<string, unknown>) => string, words: Words, here?: Id): PaletteGroup[] {
  const group = (key: Found, find: (text: string) => PaletteResult[]): PaletteGroup => ({ key, label: t(`chat.search.${key}`), search: async (_, text) => find(text).slice(0, key === 'messages' ? 6 : 4) })
  return [
    group('conversations', (text) => begunBy(text, [...mine(state), ...others()].filter(({ id }) => holds(text, labelOf(state, id))).map((each) => ({ id: each.id, label: words.named(each.id), hint: each.kind !== 'channel' ? personIn(state, each.id)?.role : isMine(state, each.id) ? each.purpose : t('chat.search.notJoined', { purpose: each.purpose }) })))),
    // Whom you write with already stands above, as the conversation it leads to.
    group('people', (text) => begunBy(text, searchPeople(state, text).filter(({ id }) => id !== state.me && directWith(state, [id]) === undefined).map((person) => ({ id: person.id, label: person.name, hint: person.role })))),
    group('files', (text) => searchFiles(state, text).map((file) => {
      const newer = replacedBy(state, file.id)
      const valid = newer === undefined ? (file.replaces === undefined ? undefined : t('chat.search.valid')) : t('chat.search.replaced', { revision: revisionOf(newer) ?? '' })
      return { id: file.id, label: file.name, hint: [words.who(file.from), words.after(file.at), valid].filter(Boolean).join(', ') }
    })),
    group('messages', (text) => searchMessages(state, text).map((message) => ({ id: message.id, label: passageOf(state, message, text), hint: `${words.short(message.from)}, ${words.where(message.in)}, ${words.after(message.at)}` }))),
    // Always the last entries: the same words in the view that has filters and what was said around, first in the conversation one reads.
    {
      key: 'all', label: t('chat.results.title'),
      search: async (_, typed) => {
        const text = typed.trim()
        return [...(here === undefined ? [] : [{ id: queryOf(text, here), label: t('chat.results.here', { text, name: words.where(here) }) }]), { id: queryOf(text), label: t('chat.results.all', { text }) }]
      },
    },
  ]
}

/** Where a result stands: the conversation it opens in, and the message to show there. */
export function placeFound(group: Found, id: string): { place: Place; message?: string } | undefined {
  if (group === 'conversations') return { place: { conversation: id } }
  if (group === 'people' || group === 'all') return undefined // openDirect answers with the conversation; the search is a view of its own.
  const message = group === 'files' ? postedIn(state, id).at(-1) : state.messages[id]
  if (message === undefined) return undefined
  return { place: { conversation: message.in, ...(message.thread === undefined ? {} : { thread: message.thread }) }, message: message.id }
}

