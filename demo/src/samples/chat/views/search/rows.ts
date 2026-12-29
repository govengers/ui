// What was found, as the rows of one list: a message is the sentence with the words, by whom and where.
import type { ListItem, ItemGroup } from '../../../../../../ui/ItemList/items'
import type { IconName } from '../../../../../../ui/Icon/icons'
import { memberCount, personOf } from '../../derive/places'
import { answeredBy, naming, passageOf, spoken } from '../../derive/search'
import { firstName, holds } from '../../derive/text'
import { placeIcon } from '../../marks'
import { state } from '../../state'
import type { Channel, FileItem, Message, Person } from '../../types'
import type { Words } from '../../words'

export interface Row extends ListItem {
  kind: 'message' | 'file' | 'person' | 'channel' | 'recent'
  /** Behind the title, quieter: where it was said. */
  place?: string
  said?: string
  sign?: IconName
  face?: { name: string; status?: Person['presence'] }
  file?: FileItem
}
type Translate = (key: string, named?: Record<string, unknown> | number) => string

export function useRows(t: Translate, words: Words) {
  /** The sentence with the words. Where only the answer and what it answers have all of them, both. */
  function saidIn(message: Message, query: string): string {
    const said = passageOf(state, message, query) || words.line(message)
    const before = holds(query, spoken(state, message)) ? undefined : answeredBy(state, message, query)
    return before === undefined ? said : t('chat.results.answers', { name: before.from === state.me ? words.who(before.from) : firstName(personOf(state, before.from)), question: passageOf(state, before, query), answer: said })
  }
  function ofMessage(message: Message, query: string): Row {
    const place = words.where(message.in)
    return {
      kind: 'message', id: message.id, title: words.who(message.from), face: { name: personOf(state, message.from).name }, end: words.when(message.at),
      // From Seun in the conversation with Seun: once is enough.
      ...(message.thread !== undefined ? { place: t('chat.results.threadIn', { place }) } : place === words.who(message.from) ? {} : { place }), said: saidIn(message, query),
    }
  }
  const ofFile = (file: FileItem): Row => ({ kind: 'file', id: file.id, title: file.name, end: words.when(file.at), file, said: [words.who(file.from), words.standing(file)].filter(Boolean).join(', ') })
  const ofPerson = (person: Person): Row => ({ kind: 'person', id: person.id, title: person.name, face: { name: person.name, status: person.presence }, said: [person.role, person.status].filter(Boolean).join('. ') })
  const ofChannel = (channel: Channel): Row => ({ kind: 'channel', id: channel.id, title: channel.name, sign: placeIcon(channel), said: channel.purpose, end: channel.archivedAt === undefined ? t('chat.talk.channel', memberCount(channel)) : t('chat.about.archived') })

  /** Before anything is looked for: what you looked for last, and the messages that name you. */
  const before = (): ItemGroup<Row>[] => [
    { id: 'recent', label: t('chat.results.recent'), count: false, items: state.searches.map((text) => ({ kind: 'recent', id: `recent:${text}`, title: text, sign: 'rotate-ccw-clock' })) },
    { id: 'naming', label: t('chat.results.naming'), count: false, items: naming(state).slice(0, 8).map((message) => ofMessage(message, firstName(personOf(state, state.me)))) },
  ]
  return { ofMessage, ofFile, ofPerson, ofChannel, before }
}
