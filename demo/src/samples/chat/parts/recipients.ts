// Who a file or a message can go to: everybody you work with and every conversation you may write in.
// A person without a conversation gets one the moment something is sent.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ListOption } from '../../../../../ui/listbox'
import { openDirect } from '../commands/channels'
import { guestsIn } from '../derive/files'
import { directWith, isChannel, memberCount, mine } from '../derive/places'
import { peopleOf } from '../derive/search'
import { placeIcon } from '../marks'
import { state, type Inverse } from '../state'
import type { Id } from '../types'
import { useWords } from '../words'

/** A person stands for the conversation with them: "@wiebke". */
const person = (id: Id): string => `@${id}`

export function useRecipients(): ComputedRef<ListOption[]> {
  const { t } = useI18n()
  const words = useWords()
  return computed(() => [
    ...peopleOf(state).filter(({ id }) => id !== state.me).map(({ id, name, role }) => ({ value: person(id), label: name, hint: role, avatar: true, group: t('chat.search.people') })),
    ...mine(state).filter((at) => (isChannel(at) ? at.postOnly?.includes(state.me) !== false : at.people.length > 1))
      .map((at) => ({ value: at.id, label: words.where(at.id), ...(isChannel(at) ? { hint: at.purpose } : {}), icon: placeIcon(at), group: t('chat.nav.conversations') })),
  ])
}

/** The option of a conversation. */
export const recipientOf = (conversation: Id): string => {
  const at = state.conversations[conversation]
  return at?.kind === 'direct' && at.people.length === 1 ? person(at.people[0]!) : conversation
}
/** The conversation of an option, opened when it is not there yet; `back` closes it again. */
export function conversationWith(recipient: string): { id: Id; back: Inverse } {
  if (!recipient.startsWith('@')) return { id: recipient, back: () => undefined }
  const opened = openDirect({ people: [recipient.slice(1)] })
  return { id: opened.id, back: opened }
}

/** Who will read it there: "11 people see it, Wiebke Ohm as a guest". */
export function useReaders() {
  const { t } = useI18n()
  return (recipient: string | null): string | undefined => {
    if (recipient === null) return undefined
    const id = recipient.startsWith('@') ? directWith(state, [recipient.slice(1)])?.id : recipient
    const at = id === undefined ? undefined : state.conversations[id]
    const guests = at === undefined ? (state.people[recipient.slice(1)]?.guest ? [state.people[recipient.slice(1)]!] : []) : guestsIn(state, at.id)
    if (at?.kind !== 'channel') return guests.length > 0 ? t('chat.share.guest', { name: guests[0]!.name, role: guests[0]!.role }) : undefined
    const n = memberCount(at)
    return guests.length > 0 ? t('chat.share.readersGuest', { n, name: guests.map(({ name }) => name).join(', ') }, n) : t('chat.share.readers', { n }, n)
  }
}
