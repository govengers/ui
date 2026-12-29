<script setup lang="ts">
// The head of a conversation: what it is about, where it stands and who is in it, and what can be done
// with it. The way back, or the X of a thread, comes with PaneHead.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useNow } from '../../../../../ui/now'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { openIn } from '../derive/decisions'
import { personIn } from '../derive/places'
import { startOf } from '../derive/talks'
import { addressOf } from '../places'
import type { Talk } from '../talk'
import { later, momentOf } from '../time'
import { state } from '../state'
import type { Id, Place } from '../types'
import { useWords } from '../words'
import ThreadTitle from './ThreadTitle.vue'

const props = defineProps<{ talk: Talk; place: Place; /** How many messages were new when it was opened. */ news?: number; level?: 1 | 2 | undefined; /** No room: of a channel how many are in it, of a person what they say of themselves, of a thread where it is and no way to rename it. */ brief?: boolean; /** Its channel stands next to it. */ beside?: boolean }>()
const emit = defineEmits<{ news: []; /** To the question that waits. */ asked: [message: Id] }>()
defineSlots<{ default?: () => unknown }>()
const { t } = useI18n()
const words = useWords()
const minute = useNow('minute')

const title = computed(() => words.titleOf(props.place))
/** The first message of a thread that is still there: it can be given a name. */
const named = computed(() => (props.place.thread !== undefined && (!props.brief || renaming.value) && props.talk.root.value?.deletedAt === undefined ? props.place.thread : undefined))
/** Where there is no room for the sign, a menu begins it. */
const renaming = ref(false)
const naming = useTemplateRef<InstanceType<typeof ThreadTitle>>('naming')
watch(() => props.place.thread, () => { renaming.value = false })
defineExpose({
  async rename(): Promise<void> {
    renaming.value = true
    await nextTick()
    void naming.value?.edit()
  },
})
/** What is still asked in it, and only without that what it led to: the first message, which says so, is out of sight as soon as there are more than a few. */
const open = computed(() => (props.beside ? openIn(props.talk.messages.value) : undefined))
const outcome = computed(() => (props.beside && !open.value ? props.talk.thread.value?.outcome : undefined))
/** The one other person of a direct conversation. */
const person = computed(() => personIn(state, props.place.conversation))
/** Who they are, what they say of themselves, and their clock when it is not yours; what a channel is for. */
const about = computed(() => {
  const at = props.talk.conversation.value
  if (at?.kind === 'channel') return (props.brief ? '' : at.purpose) || t('chat.talk.channel', props.talk.count.value)
  const who = person.value
  if (who === undefined) return t('chat.talk.channel', props.talk.count.value)
  // Outside their hours the line over the field has their time.
  const time = who.hoursAhead === 0 || startOf(who, momentOf(minute.value)) !== undefined ? undefined : t('chat.person.localTime', { time: words.clock(later(momentOf(minute.value), who.hoursAhead * 60)), name: words.short(who.id) })
  return [props.brief && who.status ? undefined : who.role, who.status, time].filter(Boolean).join('. ')
})
</script>

<template>
  <PaneHead class="head" :title="title" :level="level">
    <template v-if="named" #title><ThreadTitle ref="naming" :key="named" :thread="named" :title="title" @end="renaming = false" /></template>
    <template #subtitle>
      <span class="under">
        <button v-if="open" type="button" class="news asked" @click="emit('asked', open.id)"><span>{{ words.wanted(open.decision) }}</span></button>
        <span v-else class="line" :data-way="(brief && place.thread !== undefined && !outcome) || undefined"><template v-if="outcome"><Icon name="flag" size="sm" :label="t('chat.outcome.label')" />{{ words.settled(outcome) }}</template>
        <template v-else-if="beside && place.thread !== undefined">{{ t('chat.talk.threadBeside', talk.count.value) }}</template>
        <RouterLink v-else-if="brief && place.thread !== undefined" :to="addressOf({ conversation: place.conversation }, place.thread)">{{ words.where(place.conversation) }}</RouterLink>
        <i18n-t v-else-if="place.thread !== undefined" :keypath="news ? 'chat.talk.threadIn' : 'chat.talk.thread'" :plural="talk.count.value" scope="global">
          <template #place><RouterLink :to="addressOf({ conversation: place.conversation }, place.thread)">{{ words.where(place.conversation) }}</RouterLink></template>
          <template #n>{{ talk.count.value }}</template>
        </i18n-t>
        <template v-else>{{ about }}</template></span>
        <button v-if="news && !outcome && !open" type="button" class="news" @click="emit('news')">{{ t('chat.talk.news', news) }}</button>
      </span>
    </template>
    <template v-if="$slots.default" #actions><slot /></template>
  </PaneHead>
</template>

<style scoped>
.under { display: flex; gap: var(--ui-space-3); }
/* The line under the link stands inside of what is cut, in every face. */
.line { min-width: 0; margin-block-end: -0.2em; padding-block-end: 0.2em; overflow: hidden; text-overflow: ellipsis; }
.line :deep(.ui-icon) { margin-inline-end: var(--ui-space-1); vertical-align: -0.2em; }
.under :deep(a) { color: inherit; text-underline-offset: 0.2em; }
.news { position: relative; flex: none; padding: 0; border: 0; background: none; color: var(--ui-link); font: inherit; font-weight: var(--ui-weight-medium); cursor: pointer; }
/* What is too long is cut inside of it, so that a finger still finds it beyond its letters. */
.news.asked { flex: 0 1 auto; min-width: 0; }
.asked span { display: block; overflow: hidden; text-overflow: ellipsis; }
@media (hover: hover) { .news:hover { text-decoration: underline; text-underline-offset: 0.2em; } }
/* The line above cuts for itself, so that a finger finds "8 new" beyond its letters. */
.head :deep(.ui-pane-head__subtitle) { overflow: visible; }
@media (pointer: coarse) { .line[data-way] { overflow: clip visible; } .line[data-way] a { position: relative; } .line[data-way] a::after { content: ""; position: absolute; inset-inline: 0; inset-block: calc((100% - var(--ui-touch-min)) / 2); } .news::after { content: ""; position: absolute; inset: calc((100% - var(--ui-touch-min)) / 2) calc(var(--ui-space-3) * -1); } }
</style>
