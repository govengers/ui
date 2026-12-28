// A row of the start view: who, what they want from you, and where that stands.
import { useI18n } from 'vue-i18n'
import type { IconName } from '../../../../../../ui/Icon/icons'
import type { ListItem } from '../../../../../../ui/ItemList/items'
import type { Entry, Following } from '../../derive/catchup'
import { nameOf } from '../../derive/places'
import { firstName, sentencesOf } from '../../derive/text'
import { placeIcon } from '../../marks'
import { state } from '../../state'
import type { Message, Moment } from '../../types'
import { useWords } from '../../words'

export interface Row extends ListItem {
  wants: string
  about: string
  at: Moment
  /** Whose face stands before it; a place that is only followed has the icon of its kind. */
  face?: string
}

/** What somebody wrote, as running text: a list has no room for a table. */
const spoken = ({ text, decision, files }: Message): string => sentencesOf(text).join(' ') || decision?.title || files?.map((id) => state.files[id]?.name).filter(Boolean).join(', ') || ''

export function useLines() {
  const { t } = useI18n()
  const words = useWords()

  function linesOf({ reason, place, message }: Entry): Pick<Row, 'wants' | 'about'> {
    switch (reason.kind) {
      case 'decide': case 'asks': return { wants: words.why(reason), about: words.titleOf(place) }
      case 'named': return { wants: spoken(message), about: words.titleOf(place) }
      case 'answered': return { wants: t('chat.person.says', { name: t('chat.person.you'), text: sentencesOf(reason.text).join(' ') }), about: words.why(reason) }
      case 'decided': return { wants: message.decision?.title ?? spoken(message), about: words.why(reason) }
      default: return { wants: spoken(message), about: words.why(reason) }
    }
  }
  const ofEntry = (entry: Entry): Row => ({ id: entry.id, title: entry.person.name, face: entry.person.name, end: words.when(entry.message.at), at: entry.message.at, unread: entry.unread > 0, ...linesOf(entry) })

  /** What you follow is about the place, not about one person. */
  function ofFollowing({ id, place, message, person, unread }: Following): Row {
    const thread = place.thread !== undefined
    const icon: IconName = thread ? 'message-square' : placeIcon(state.conversations[place.conversation]!)
    return {
      id, icon, title: thread ? words.titleOf(place) : nameOf(state, place.conversation), end: words.when(message.at), at: message.at, unread: unread > 0,
      wants: t('chat.person.says', { name: person.app ? person.name : firstName(person), text: spoken(message) }),
      about: unread === 0 ? t('chat.catchUp.read') : t('chat.catchUp.news', unread),
    }
  }
  return { ofEntry, ofFollowing }
}
