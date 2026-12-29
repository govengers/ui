// The groups of the search over everything (Ctrl K), read from the state: no server is asked.
import type { PaletteGroup, PaletteResult } from '../../../../ui/blocks/CommandPalette/palette'
import { byVersion, postedIn } from './derive/files'
import { labelOf, passageOf, searchFiles, searchMessages, searchPeople } from './derive/search'
import { roomsOf } from './derive/channels'
import { directWith, isMine, mine, personIn } from './derive/places'
import { fold, holds } from './derive/text'
import { state } from './state'
import type { Channel, Conversation, FileItem, Id, Message, Person, Place } from './types'
import type { Words } from './words'

export type Found = 'conversations' | 'people' | 'files' | 'messages' | 'all'

/** Open channels one is not in: read before one joins. */
const others = (): Channel[] => roomsOf(state).filter(({ joined, channel }) => !joined && channel.archivedAt === undefined).map(({ channel }) => channel)

/** What begins with the text first: "se" means Seun before harbour-museum. Then what has it in its name, then what was found by what it does or is about. */
function begunBy<T extends { id: Id }>(text: string, records: T[], name: (id: Id) => string): T[] {
  const begins = (id: Id): boolean => fold(name(id)).split(/[^\p{L}\d]+/u).some((word) => word.startsWith(fold(text.replace(/^[#@]/, '').trim())))
  const rank = ({ id }: T): number => (begins(id) ? 0 : holds(text, name(id)) ? 1 : 2)
  return [...records].sort((one, other) => rank(one) - rank(other))
}

/** The query of the search view: these words, in one conversation or everywhere. */
const queryOf = (q: string, place?: Id): string => new URLSearchParams({ q, ...(place === undefined ? {} : { in: place }) }).toString()

/** One kind of record: what fits a text, what one of them says in the list, and the one with an id, for what was chosen before. */
interface Kind<T> { find: (text: string) => T[]; of: (record: T, text: string) => PaletteResult; there: (id: Id) => T | undefined; all?: PaletteGroup['all'] }

/** The groups in the order they stand. `t` is vue-i18n's, `here` the conversation on the screen. */
export function findGroups(t: (key: string, named?: Record<string, unknown>) => string, words: Words, here?: Id): PaletteGroup[] {
  const group = <T>(key: Found, { find, of, there, all }: Kind<T>): PaletteGroup => ({
    key, label: t(`chat.search.${key}`), all,
    recall: (id) => { const record = there(id); return record === undefined ? undefined : of(record, '') },
    async search(_, text) { const found = find(text).map((record) => of(record, text)); return { results: found.slice(0, key === 'messages' ? 6 : 4), total: found.length } },
  })
  const purposeOf = (each: Conversation): string | undefined => (each.kind === 'channel' ? each.purpose : personIn(state, each.id)?.role)
  return [
    group<Conversation>('conversations', {
      find: (text) => begunBy(text, [...mine(state), ...others()].filter((each) => holds(text, labelOf(state, each.id), purposeOf(each))), words.named),
      of: (each) => ({ id: each.id, label: words.named(each.id), hint: each.kind !== 'channel' || isMine(state, each.id) ? purposeOf(each) : t('chat.search.notJoined', { purpose: each.purpose }) }),
      there: (id) => { const each = state.conversations[id]; return each?.kind === 'channel' && each.private && !isMine(state, id) ? undefined : each },
    }),
    // Whom you write with already stands above, as the conversation it leads to.
    group<Person>('people', {
      find: (text) => begunBy(text, searchPeople(state, text).filter(({ id }) => directWith(state, [id]) === undefined), words.who),
      of: (person) => ({ id: person.id, label: person.name, hint: person.role }), there: (id) => state.people[id],
    }),
    // As many as the view of the files shows: a replaced plan stands inside the one that counts.
    group<FileItem>('files', {
      find: (text) => byVersion(state, searchFiles(state, text)).map(({ file }) => file),
      of: (file) => ({ id: file.id, label: file.name, hint: [words.standing(file), words.short(file.from), words.after(file.at)].filter(Boolean).join(', ') }),
      there: (id) => (postedIn(state, id).length === 0 ? undefined : state.files[id]), all: (text) => ({ name: 'files', query: { q: text } }),
    }),
    group<Message>('messages', {
      find: (text) => searchMessages(state, text),
      of: (message, text) => ({ id: message.id, label: passageOf(state, message, text), hint: `${words.short(message.from)}, ${words.where(message.in)}, ${words.after(message.at)}` }),
      there: (id) => { const message = state.messages[id]; return message === undefined || message.deletedAt !== undefined || !isMine(state, message.in) ? undefined : message },
    }),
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

/** Where a result stands: the conversation it opens in, and the message to show there. Nowhere, when it went while it stood in the list. */
export function placeFound(group: 'conversations' | 'files' | 'messages', id: string): { place: Place; message?: string } | undefined {
  if (group === 'conversations') return state.conversations[id] && { place: { conversation: id } }
  const message = group === 'files' ? postedIn(state, id).at(-1) : state.messages[id]
  if (message === undefined || message.deletedAt !== undefined) return undefined
  return { place: { conversation: message.in, ...(message.thread === undefined ? {} : { thread: message.thread }) }, message: message.id }
}

