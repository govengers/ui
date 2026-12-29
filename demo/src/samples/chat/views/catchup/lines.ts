// A row of the start view: who, what they want from you, and where that stands.
import { useI18n } from 'vue-i18n'
import type { ListItem } from '../../../../../../ui/ItemList/items'
import type { Entry, Following } from '../../derive/catchup'
import { personOf, placeId } from '../../derive/places'
import { firstName, questionIn, sentencesOf } from '../../derive/text'
import { state } from '../../state'
import type { Message, Moment, Place } from '../../types'
import { useWords } from '../../words'

export interface Row extends ListItem {
  wants: string
  about: string
  /** What you have begun to write there. */
  draft: string | undefined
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
      case 'decided': case 'expired': return { wants: message.decision?.title ?? words.line(message), about: words.why(reason) }
      case 'direct': return { wants: lastAsked(message) ?? words.line(message), about: reason.guest ? `${t('chat.person.guest')}, ${personOf(state, message.from).role}` : '' }
      default: return { wants: words.line(message), about: words.why(reason) }
    }
  }
  /** What leads up to a question may fill the row: then it says the question. */
  function lastAsked({ text }: Message): string | undefined {
    const sentences = sentencesOf(text)
    const question = questionIn(text)
    return question !== undefined && sentences.length > 1 && sentences.at(-1)!.endsWith('?') ? words.why({ kind: 'asks', question }) : undefined
  }
  /** Something is written there and not sent: whoever sees that goes on writing. */
  const begun = (place: Place): string | undefined => { const text = state.drafts[placeId(place)]?.text.trim(); return text ? t('chat.person.says', { name: t('chat.list.draft'), text }) : undefined }
  const ofEntry = (entry: Entry): Row => ({ id: entry.id, title: entry.person.name, sign: { face: entry.person.name }, end: words.when(entry.message.at), at: entry.message.at, unread: entry.unread > 0, draft: begun(entry.place), ...linesOf(entry) })

  /** What you follow is about the place, not about one person. */
  function ofFollowing({ id, place, message, person, unread }: Following): Row {
    return {
      id, sign: { place }, title: place.thread === undefined ? words.named(place.conversation) : words.titleOf(place), end: words.when(message.at), at: message.at, unread: unread > 0,
      wants: t('chat.person.says', { name: person.app ? person.name : firstName(person), text: words.line(message) }),
      draft: begun(place), about: unread === 0 ? t('chat.catchUp.read') : t('chat.catchUp.news', unread),
    }
  }
  return { ofEntry, ofFollowing }
}
