<script setup lang="ts" generic="Message extends ListMessage">
// MessageRow: one message of MessageList: who and when at the head of a group, the text, what became
// of it (on its way, not sent, edited, deleted), what hangs on it and, while the row is under the
// pointer or the keys, its actions above its upper corner, so that nothing moves for them and
// its own words stay free. For a finger a Button at the end of its first line brings them. They come along at the edge of the list with a message that is longer.
// The line of the new ones stands with the first of them, so that no row is drawn anew when it goes.
import { Comment, computed, Fragment, inject, onBeforeUpdate, onUpdated, ref, type VNode } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../Avatar/Avatar.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import { messageContext } from './context'
import type { ListMessage, MessageAuthor } from './rows'

const props = defineProps<{
  message: Message
  author: MessageAuthor
  /** The head of a group. */
  first: boolean
  /** The new ones begin here, and how many they are. */
  news: number | undefined
  own: boolean
  turns: boolean
  time: string
  hasActions: boolean
  canRecall: boolean
}>()
const emit = defineEmits<{ read: []; retry: []; recall: [] }>()
const slots = defineSlots<{
  author?: (scope: { author: MessageAuthor; message: Message }) => unknown
  text?: (scope: { message: Message }) => unknown
  extras?: (scope: { message: Message }) => unknown
  actions?: (scope: { message: Message }) => unknown
}>()
const { t } = useI18n()

const list = inject(messageContext)!
const { narrow, touch } = list
const active = computed(() => list.isActive(props.message.id))
/** Something stands in it: a Button that opens nothing is none. */
const drawn = (nodes: unknown): boolean => Array.isArray(nodes) && (nodes as VNode[]).some((node) => node.type !== Comment && (node.type !== Fragment || drawn(node.children)))
const reachable = computed(() => props.hasActions && touch.value && !props.message.deletedAt && drawn(slots.actions?.({ message: props.message })))
const open = computed(() => list.isOpen(props.message.id))
const stop = computed(() => list.stop.value === props.message.id)
const marked = computed(() => list.marked.value === props.message.id)
const fresh = computed(() => list.fresh.value === props.message.id)
const meant = computed(() => list.meant.value === props.message.id)

/** Mark read, Send again and Delete go with what they did: the message they stood at keeps the focus. */
const row = ref<HTMLElement | null>(null)
const line = ref<HTMLElement | null>(null)
let held = false
onBeforeUpdate(() => {
  const at = document.activeElement
  // A control that goes says that the focus left it, and that draws the row once more before it is through.
  held ||= at !== null && at !== row.value && [row, line].some(({ value }) => value?.contains(at))
})
onUpdated(() => {
  if (held && document.activeElement === document.body) row.value?.focus({ preventScroll: true })
  held = false
})
</script>

<template>
  <div v-if="news" ref="line" class="ui-messages__news" data-news data-messages-line>
    <span>{{ t('ui.messagesNew', { n: news }, news) }}</span>
    <Button size="sm" variant="ghost" @click="emit('read')">{{ t('ui.messagesRead') }}</Button>
  </div>
  <article
    ref="row" class="ui-message" :class="{ 'ui-changed': meant }" :data-message="message.id" :data-first="first || undefined" :data-own="own || undefined" :data-fresh="fresh || undefined"
    :data-state="message.deletedAt ? 'deleted' : message.state" :data-active="active || undefined" :aria-current="marked ? 'true' : undefined"
    :aria-label="`${own ? t('ui.messageYou') : author.name}, ${time}`" :tabindex="stop ? 0 : -1" :data-reach="reachable || undefined"
  >
    <div v-if="!turns" class="ui-message__side">
      <Avatar v-if="first" :name="author.name" :src="author.avatar" :kind="author.kind" :icon="author.icon" :size="narrow ? 'sm' : 'md'" aria-hidden="true" />
      <time v-else-if="active" class="ui-message__gutter" :datetime="message.at">{{ time }}</time>
    </div>
    <button v-if="reachable && turns && own" type="button" class="ui-message__more" :aria-label="t('ui.messageActions', { name: t('ui.messageYou'), time })" :aria-expanded="open" @click="list.toggle(message.id)"><Icon name="ellipsis" /></button>
    <div class="ui-message__body">
      <button v-if="reachable && !(turns && own)" type="button" class="ui-message__more" :aria-label="t('ui.messageActions', { name: own ? t('ui.messageYou') : author.name, time })" :aria-expanded="open" @click="list.toggle(message.id)"><Icon name="ellipsis" /></button>
      <div v-if="first && !turns" class="ui-message__head">
        <span class="ui-message__name"><slot name="author" :author="author" :message="message">{{ author.name }}</slot></span>
        <time class="ui-message__time" :datetime="message.at">{{ time }}</time>
      </div>
      <p v-if="message.deletedAt" class="ui-message__gone" data-spoken>{{ t('ui.messageDeleted') }}</p>
      <div v-else class="ui-message__text" data-spoken><slot name="text" :message="message">{{ message.text }}</slot></div>
      <p v-if="message.editedAt && !message.deletedAt" class="ui-message__note">{{ t('ui.messageEdited') }}</p>
      <p v-if="message.state === 'waiting'" class="ui-message__note"><Icon name="clock" size="sm" />{{ t('ui.messageWaits') }}</p>
      <div v-else-if="message.state === 'failed'" class="ui-message__failed">
        <p data-spoken><Icon name="circle-exclamation-point" size="sm" /><span>{{ [t('ui.messageNotSent'), message.error].filter(Boolean).join(' ') }}</span></p>
        <Button size="sm" @click="emit('retry')">{{ t('ui.messageRetry') }}</Button>
        <Button v-if="canRecall" size="sm" variant="ghost" @click="emit('recall')">{{ t('ui.messageRecall') }}</Button>
      </div>
      <slot name="extras" :message="message" />
    </div>
    <div v-if="hasActions && active && !message.deletedAt" class="ui-message__rail" data-message-actions>
      <div class="ui-message__actions" role="group" :aria-label="t('ui.actions')"><slot name="actions" :message="message" /></div>
    </div>
  </article>
</template>

<style scoped src="./MessageRow.css"></style>
