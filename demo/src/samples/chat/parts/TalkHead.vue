<script setup lang="ts">
// The head of a conversation: what it is about, where it stands and who is in it. Before it a way back,
// behind it what can be done with it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useNow } from '../../../../../ui/now'
import { addressOf } from '../places'
import type { Talk } from '../talk'
import { later, momentOf } from '../time'
import { state } from '../state'
import type { Person, Place } from '../types'
import { useWords } from '../words'

const props = defineProps<{ talk: Talk; place: Place; /** How many messages were new when it was opened. */ news?: number; /** It is the page: its name is the h1. */ heading?: boolean }>()
const emit = defineEmits<{ news: [] }>()
defineSlots<{ lead?: () => unknown; default?: () => unknown }>()
const { t } = useI18n()
const words = useWords()
const minute = useNow('minute')

const title = computed(() => words.titleOf(props.place))
/** The one other person of a direct conversation. */
const person = computed<Person | undefined>(() => {
  const at = props.talk.conversation.value
  return at?.kind === 'direct' && at.people.length === 1 ? state.people[at.people[0]!] : undefined
})
/** Who they are, what they say of themselves, and their clock when it is not yours. */
const about = computed(() => {
  const who = person.value
  if (who === undefined) return ''
  const time = who.hoursAhead === 0 ? undefined : t('chat.person.localTime', { time: words.clock(later(momentOf(minute.value), who.hoursAhead * 60)), name: words.short(who.id) })
  return [who.role, who.status, time].filter(Boolean).join('. ')
})
const purpose = computed(() => (props.talk.conversation.value?.kind === 'channel' ? props.talk.conversation.value.purpose : ''))
</script>

<template>
  <header class="head">
    <slot name="lead" />
    <div class="what">
      <component :is="heading ? 'h1' : 'h2'" class="title">{{ title }}</component>
      <p class="under">
        <span class="line"><i18n-t v-if="place.thread !== undefined" keypath="chat.talk.thread" :plural="talk.count.value" scope="global">
          <template #place><RouterLink :to="addressOf({ conversation: place.conversation }, place.thread)">{{ words.where(place.conversation) }}</RouterLink></template>
          <template #n>{{ talk.count.value }}</template>
        </i18n-t>
        <template v-else-if="person">{{ about }}</template>
        <template v-else>{{ [purpose, t('chat.talk.channel', { n: talk.count.value })].filter(Boolean).join('. ') }}</template></span>
        <button v-if="news" type="button" class="news" @click="emit('news')">{{ t('chat.talk.news', news) }}</button>
      </p>
    </div>
    <div v-if="$slots.default" class="can"><slot /></div>
  </header>
</template>

<style scoped>
.head { display: flex; flex: none; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-topbar-h); padding: calc(var(--ui-space-2) + env(safe-area-inset-top, 0px)) var(--ui-page-p) var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.what { flex: 1; min-width: 0; }
/* The icon stands on the edge of the text below, not its box. */
.head > :deep(.ui-button:first-child) { margin-inline: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
.title { margin: 0; overflow: hidden; font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); text-overflow: ellipsis; white-space: nowrap; }
.under { display: flex; gap: var(--ui-space-3); margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
.line { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.under :deep(a) { color: inherit; text-underline-offset: 0.2em; }
.news { position: relative; flex: none; padding: 0; border: 0; background: none; color: var(--ui-accent); font: inherit; font-weight: var(--ui-weight-medium); cursor: pointer; }
@media (hover: hover) { .news:hover { text-decoration: underline; text-underline-offset: 0.2em; } }
.can { display: flex; flex: none; align-items: center; gap: var(--ui-space-2); }
/* Icons alone bring their own room. */
.can:has(> :deep(.ui-button[data-variant="ghost"])) { gap: 0; }
@media (pointer: coarse) { .news::after { content: ""; position: absolute; inset: calc(var(--ui-space-3) * -1); } }
</style>
