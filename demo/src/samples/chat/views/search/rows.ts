// What was found, as the rows of one list: a message is the sentence with the words, by whom and where.
import type { ListItem, ItemGroup } from '../../../../../../ui/ItemList/items'
import type { IconName } from '../../../../../../ui/Icon/icons'
import { memberCount, personOf } from '../../derive/places'
import { replacedBy, revisionOf } from '../../derive/files'
import { naming, passageOf } from '../../derive/search'
import { firstName } from '../../derive/text'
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
  function ofMessage(message: Message, query: string): Row {
    const place = words.where(message.in)
    return {
      kind: 'message', id: message.id, title: words.who(message.from), face: { name: personOf(state, message.from).name }, end: words.when(message.at),
      // From Seun in the conversation with Seun: once is enough.
      ...(message.thread !== undefined ? { place: t('chat.results.threadIn', { place }) } : place === words.who(message.from) ? {} : { place }), said: passageOf(state, message, query) || words.line(message),
    }
  }
  function ofFile(file: FileItem): Row {
    const newer = replacedBy(state, file.id)
    return { kind: 'file', id: file.id, title: file.name, end: words.when(file.at), file, said: [words.who(file.from), newer && t('chat.search.replaced', { revision: revisionOf(newer) ?? '' })].filter(Boolean).join(', ') }
  }
  const ofPerson = (person: Person): Row => ({ kind: 'person', id: person.id, title: person.name, face: { name: person.name, status: person.presence }, said: [person.role, person.status].filter(Boolean).join('. ') })
  const ofChannel = (channel: Channel): Row => ({ kind: 'channel', id: channel.id, title: channel.name, sign: placeIcon(channel), said: channel.purpose, end: t('chat.talk.channel', memberCount(channel)) })

  /** Before anything is looked for: what you looked for last, and the messages that name you. */
  const before = (): ItemGroup<Row>[] => [
    { id: 'recent', label: t('chat.results.recent'), count: false, items: state.searches.map((text) => ({ kind: 'recent', id: `recent:${text}`, title: text, sign: 'history' })) },
    { id: 'naming', label: t('chat.results.naming'), count: false, items: naming(state).slice(0, 8).map((message) => ofMessage(message, firstName(personOf(state, state.me)))) },
  ]
  return { ofMessage, ofFile, ofPerson, ofChannel, before }
}
