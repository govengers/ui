<script setup lang="ts">
// What the settings would have done with the real messages since the last visit: which would have told you at
// once, which would have been held, and what you would not have heard of. Each row leads to its message, and
// where a choice was wrong the row itself puts it right.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Avatar from '../../../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import ItemList, { type ItemGroup, type ListItem } from '../../../../../../ui/ItemList/ItemList.vue'
import { useChanged } from '../../../../../../ui/changed'
import type { Told } from '../../derive/notify'
import { addresses, personOf, placeOf } from '../../derive/places'
import { passageOf } from '../../derive/search'
import { placeIcon } from '../../marks'
import { addressOf } from '../../places'
import { state } from '../../state'
import { useWaiting } from '../../store'
import type { Id, Person } from '../../types'
import { useWords } from '../../words'
import { useRules } from './rules'

const { t } = useI18n()
const words = useWords()
const waiting = useWaiting()
const { rules, shown, told, letThrough, setLevel } = useRules()
const { changed } = useChanged(told)

type Row = ListItem & { person?: Person; /** The channel it stands in. */ place?: string; /** Held: the one who could be let through. */ late?: Id; /** Quiet: the conversation that could be louder. */ quiet?: Id }
const direct = (id: Id): boolean => state.conversations[id]?.kind === 'direct'

/** Why it tells you, in two words; a question of theirs says more than the name in it. */
const reason = ({ message, why, word }: Told): string => t(`chat.notifications.why.${why !== 'addressed' ? why : message.decision?.of === state.me ? 'asks' : direct(message.in) ? 'direct' : why}`, { word })
function rowOf(told: Told): Row {
  const { message, until, why, word } = told
  const person = personOf(state, message.from)
  return {
    id: message.id, person, title: person.name, ...(direct(message.in) ? {} : { place: words.where(message.in) }),
    end: words.clock(message.at), text: passageOf(message, word ?? ''), to: addressOf(placeOf(message), message.id),
    // Where every message tells you there is no reason to look for.
    ...(why === 'every' && rules.value.about === 'all' ? {} : { note: reason(told) }),
    // Only what is meant for you is let through, whoever writes.
    ...(until !== undefined && addresses(state, message) ? { late: message.from } : {}),
  }
}
const groups = computed<ItemGroup<Row>[]>(() => {
  const { now, held, quiet, all } = shown.value
  const begins = [...new Set(held.map(({ until }) => until!))].sort()
  return [
    { id: 'now', label: t('chat.notifications.now'), items: now.map(rowOf) },
    ...begins.map((until) => ({ id: `held ${until}`, label: t('chat.notifications.held', { time: words.by(until) }), items: held.filter((each) => each.until === until).map(rowOf) })),
    {
      id: 'quiet', label: t('chat.notifications.quiet'), folds: true, count: all - told.value,
      items: quiet.map(({ id, messages }) => ({ id: `quiet ${id}`, quiet: id, icon: placeIcon(state.conversations[id]!), title: words.where(id), text: t('chat.notifications.messages', messages), to: addressOf({ conversation: id }) })),
    },
  ]
})
/** What did not tell you is asked for: the answer to "why not about that". */
const folded = ref(['quiet'])
/** A person is let through, a channel is made louder. */
const louder = (id: Id): void => {
  const at = state.conversations[id]
  if (at?.kind === 'direct' && at.people.length === 1) letThrough(at.people[0]!)
  else setLevel(id, 'all')
}
</script>

<template>
  <div class="would">
    <EmptyState v-if="shown.all === 0" kind="all-clear" :title="t('chat.notifications.nothing')" :description="t('chat.notifications.nothingText')" />
    <template v-else>
      <p v-if="told > 0" class="sum" role="status"><strong :class="{ 'ui-changed': changed }">{{ told }}</strong> {{ t('chat.notifications.would', { all: shown.all }, shown.all) }}</p>
      <p v-else class="sum" role="status">{{ t('chat.notifications.none', shown.all) }}<RouterLink :to="{ name: 'catchUp' }">{{ t('chat.notifications.noneText', waiting.here.value) }}</RouterLink></p>
      <ItemList v-model:folded="folded" :label="t('chat.notifications.quiet')" :groups="groups" :follow="false">
        <template #lead="{ item }"><Avatar v-if="item.person" :name="item.person.name" size="sm" /><Icon v-else :name="item.icon!" /></template>
        <template #title="{ item }"><span class="who">{{ item.title }}<span v-if="item.place" class="place">{{ item.place }}</span></span></template>
        <template #action="{ item }">
          <Button v-if="item.late" size="sm" variant="ghost" data-action="setNotificationRule" :aria-label="t('chat.notifications.letIt', { name: item.person!.name })" @click="letThrough(item.late)">{{ t('chat.notifications.let') }}</Button>
          <Button v-else-if="item.quiet" size="sm" variant="ghost" data-action="setChannelLevel" :aria-label="t('chat.notifications.tellIt', { name: item.title })" @click="louder(item.quiet)">{{ t('chat.notifications.tell') }}</Button>
        </template>
      </ItemList>
    </template>
  </div>
</template>

<style scoped>
/* The rows reach the edges of what it stands in; their words stand on its margin. */
.would { --ui-list-p: var(--would-p, var(--ui-page-p)); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.would :deep(.ui-item-list) { margin-inline: calc(-1 * var(--ui-list-p)); }
.who { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.place { margin-inline-start: var(--ui-space-2); color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.sum { margin: 0; }
.sum strong { font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; line-height: var(--ui-leading-tight); }
.sum a { display: block; }
</style>
