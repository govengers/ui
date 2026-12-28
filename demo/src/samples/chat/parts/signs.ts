// The signs in a message: @ names a person, # a channel. Whoever is not in the channel is offered, too,
// and says so.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ComposerTrigger } from '../../../../../ui/blocks/Composer/composer'
import { matchOptions } from '../../../../../ui/listbox'
import { isChannel, mine } from '../derive/places'
import { peopleOf } from '../derive/search'
import { state } from '../state'
import type { Conversation, Person } from '../types'

export function useSigns(conversation: () => Conversation | undefined): ComputedRef<ComposerTrigger[]> {
  const { t } = useI18n()
  const isIn = ({ id }: Person): boolean => {
    const at = conversation()
    return at === undefined || (at.kind === 'channel' ? at.members : at.people).includes(id)
  }
  /** Found by the name and the role, whatever stands behind the name. */
  const people = computed(() => peopleOf(state).filter(({ id }) => id !== state.me).sort((one, other) => Number(isIn(other)) - Number(isIn(one)))
    .map((person) => ({ value: person.id, label: person.name, hint: person.role, away: !isIn(person) })))
  const peopleFor = (query: string) => matchOptions(people.value, query).map(({ value, label, hint, away }) => ({ value, label, hint: away ? t('chat.talk.notIn') : hint }))
  const channels = computed(() => mine(state).filter(isChannel).map(({ id, name, purpose }) => ({ value: id, label: name, hint: purpose })))
  return computed(() => [
    { sign: '@', label: t('chat.search.people'), icon: 'at-sign', options: peopleFor },
    { sign: '#', label: t('chat.nav.channels'), options: (query: string) => matchOptions(channels.value, query) },
  ])
}
