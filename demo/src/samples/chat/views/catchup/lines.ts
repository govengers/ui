// A row of the start view in three lines: who, what they want from you, and where that stands.
import { useI18n } from 'vue-i18n'
import type { Entry, Following } from '../../derive/catchup'
import { firstName, sentencesOf } from '../../derive/text'
import { nameOf } from '../../derive/places'
import { state } from '../../state'
import type { Message } from '../../types'
import { useWords } from '../../words'

export interface Lines { name: string; time: string; wants: string; about: string }

/** What somebody wrote, as running text: a list has no room for a table. */
const spoken = ({ text, decision, files }: Message): string => sentencesOf(text).join(' ') || decision?.title || files?.map((id) => state.files[id]?.name).filter(Boolean).join(', ') || ''

export function useLines() {
  const { t } = useI18n()
  const words = useWords()

  function ofEntry({ reason, place, message, person }: Entry): Lines {
    const line = { name: person.name, time: words.when(message.at) }
    switch (reason.kind) {
      case 'decide': case 'asks': return { ...line, wants: words.why(reason), about: words.titleOf(place) }
      case 'named': return { ...line, wants: spoken(message), about: words.titleOf(place) }
      case 'answered': return { ...line, wants: t('chat.person.says', { name: t('chat.person.you'), text: sentencesOf(reason.text).join(' ') }), about: words.why(reason) }
      case 'decided': return { ...line, wants: message.decision?.title ?? spoken(message), about: words.why(reason) }
      default: return { ...line, wants: spoken(message), about: words.why(reason) }
    }
  }
  /** What you follow is about the place, not about one person. */
  function ofFollowing({ place, message, person, unread }: Following): Lines {
    const said = t('chat.person.says', { name: person.app ? person.name : firstName(person), text: spoken(message) })
    return { name: place.thread === undefined ? nameOf(state, place.conversation) : words.titleOf(place), time: words.when(message.at), wants: said, about: unread === 0 ? t('chat.catchUp.read') : t('chat.catchUp.news', unread) }
  }
  return { ofEntry, ofFollowing }
}
