// A row of the start view: who, what they want from you, and where that stands.
import { useI18n } from 'vue-i18n'
import type { ListItem } from '../../../../../../ui/ItemList/items'
import type { Entry, Following } from '../../derive/catchup'
import { firstName } from '../../derive/text'
import type { Moment, Place } from '../../types'
import { useWords } from '../../words'

export interface Row extends ListItem {
  wants: string
  about: string
  at: Moment
  /** Before it: the face of whoever wants something, or the sign of a place that is only followed. */
  sign: { face: string } | { place: Place }
}

export function useLines() {
  const { t } = useI18n()
  const words = useWords()

  function linesOf({ reason, place, message }: Entry): Pick<Row, 'wants' | 'about'> {
    switch (reason.kind) {
      case 'decide': case 'asks': return { wants: words.why(reason), about: words.titleOf(place) }
      case 'named': return { wants: words.line(message), about: words.titleOf(place) }
      case 'answered': return { wants: t('chat.person.says', { name: t('chat.person.you'), text: words.line(reason.own) }), about: words.why(reason) }
      case 'decided': return { wants: message.decision?.title ?? words.line(message), about: words.why(reason) }
      default: return { wants: words.line(message), about: words.why(reason) }
    }
  }
  const ofEntry = (entry: Entry): Row => ({ id: entry.id, title: entry.person.name, sign: { face: entry.person.name }, end: words.when(entry.message.at), at: entry.message.at, unread: entry.unread > 0, ...linesOf(entry) })

  /** What you follow is about the place, not about one person. */
  function ofFollowing({ id, place, message, person, unread }: Following): Row {
    return {
      id, sign: { place }, title: place.thread === undefined ? words.named(place.conversation) : words.titleOf(place), end: words.when(message.at), at: message.at, unread: unread > 0,
      wants: t('chat.person.says', { name: person.app ? person.name : firstName(person), text: words.line(message) }),
      about: unread === 0 ? t('chat.catchUp.read') : t('chat.catchUp.news', unread),
    }
  }
  return { ofEntry, ofFollowing }
}
