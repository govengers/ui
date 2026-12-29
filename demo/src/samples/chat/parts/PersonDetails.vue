<script setup lang="ts">
// A colleague: whether they are there, what time it is for them, when they work, and what one shares with them.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useNow } from '../../../../../ui/now'
import { openDirect } from '../commands/channels'
import { filesOf } from '../derive/files'
import { mine } from '../derive/places'
import { searchMessages } from '../derive/search'
import { placeIcon } from '../marks'
import { addressOf } from '../places'
import { state } from '../state'
import { useTalking } from '../talking'
import { later, momentOf } from '../time'
import type { Person } from '../types'
import { useWords } from '../words'

const props = defineProps<{ person: Person; /** The conversation with them is on the screen: who that is stands at its head. */ here?: boolean }>()
const { t } = useI18n()
const router = useRouter()
const words = useWords()
const minute = useNow('minute')

const facts = computed((): Description[] => {
  const { status, presence, hours, hoursAhead } = props.person
  return [
    { key: 'now', label: t('chat.person.now'), value: [t(`ui.${presence}`), props.here ? undefined : status].filter(Boolean).join('. ') },
    ...(hoursAhead === 0 || props.here ? [] : [{ key: 'time', label: t('chat.person.time'), value: words.clock(later(momentOf(minute.value), hoursAhead * 60)) }]),
    { key: 'hours', label: t('chat.person.hours'), value: t('chat.person.fromTo', { from: hours[0], to: hours[1] }) },
  ]
})
/** Beside the conversation only of a guest: it matters what somebody from outside can read. */
const together = computed(() => (props.here && !props.person.guest ? [] : mine(state).filter((each) => each.kind === 'channel' && each.members.includes(props.person.id))))
const messages = computed(() => searchMessages(state, '', { from: [props.person.id] }).length)
const files = computed(() => filesOf(state).filter(({ from }) => from === props.person.id).length)
const talking = useTalking()
/** The conversation comes with the call. */
const call = (): void => void talking.start(openDirect({ people: [props.person.id] }).id)
const write = (): void => void router.push(addressOf({ conversation: openDirect({ people: [props.person.id] }).id }))
</script>

<template>
  <div class="person">
    <template v-if="!here">
      <div class="who"><Avatar :name="person.name" :status="person.presence" size="lg" aria-hidden="true" /><p>{{ person.role }}<span v-if="person.guest" class="guest">{{ t('chat.person.guest') }}</span></p></div>
      <div class="acts"><Button variant="primary" data-action="openDirect" @click="write"><template #icon><Icon name="message-square" /></template>{{ t('chat.person.write') }}</Button><Button data-action="startHuddle" @click="call"><template #icon><Icon name="headphones" /></template>{{ t('chat.huddle.start') }}</Button></div>
    </template>
    <DescriptionList :items="facts" stacked />
    <ul v-if="messages + files > 0">
      <li v-if="messages > 0"><RouterLink :to="{ name: 'search', query: { from: person.id } }"><Icon name="message-square" size="sm" /><span class="name">{{ t('chat.person.wrote', { name: words.short(person.id) }) }}</span><span class="end">{{ messages }}</span></RouterLink></li>
      <li v-if="files > 0"><RouterLink :to="{ name: 'files', query: { from: person.id } }"><Icon name="paperclip" size="sm" /><span class="name">{{ t('chat.person.posted', { name: words.short(person.id) }) }}</span><span class="end">{{ files }}</span></RouterLink></li>
    </ul>
    <section v-if="together.length > 0">
      <h3>{{ t('chat.person.together') }}</h3>
      <ul><li v-for="channel in together" :key="channel.id"><RouterLink :to="addressOf({ conversation: channel.id })"><Icon :name="placeIcon(channel)" size="sm" /><span class="name">{{ words.named(channel.id) }}</span></RouterLink></li></ul>
    </section>
  </div>
</template>

<style scoped>
.person { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); font-size: var(--ui-text-sm); }
.who { display: flex; align-items: center; gap: var(--ui-space-3); }
.who p { display: grid; margin: 0; font-size: var(--ui-text-md); }
.guest { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.acts { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
ul { margin: 0; padding: 0; list-style: none; }
a { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); margin-inline: calc(-1 * var(--ui-space-2)); padding: var(--ui-space-1) var(--ui-space-2); border-radius: var(--ui-radius-control); color: var(--ui-ink); text-decoration: none; }
a :deep(.ui-icon) { flex: none; color: var(--ui-muted); }
.name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.end { color: var(--ui-muted); font-variant-numeric: tabular-nums; }
@media (hover: hover) { a:hover { background: var(--ui-surface-2); } }
@media (pointer: coarse) { a { min-height: 2.75rem; } }
</style>
