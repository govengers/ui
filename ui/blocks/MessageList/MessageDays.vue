<script setup lang="ts" generic="Message extends ListMessage">
// MessageDays: the days of a MessageList with their rows and the line of the new ones. Apart from the
// list, so that somebody who starts to write or a scroll does not draw a thousand rows again.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import { useNow } from '../../now'
import MessageRows from './MessageRows.vue'
import { byDay, dayOf, type ListMessage, type MessageAuthor } from './rows'

const props = defineProps<{
  messages: readonly Message[]
  authorOf: (from: string) => MessageAuthor
  me: string | undefined
  turns: boolean
  newFrom: string | undefined
  opening: string | undefined
  groupMinutes: number
  hasActions: boolean
  canRecall: boolean
}>()
const emit = defineEmits<{ read: []; retry: [id: string]; recall: [id: string] }>()
defineSlots<{
  author?: (scope: { author: MessageAuthor; message: Message }) => unknown
  text?: (scope: { message: Message }) => unknown
  extras?: (scope: { message: Message }) => unknown
  actions?: (scope: { message: Message }) => unknown
}>()
const { t, locale } = useI18n()

const days = computed(() => byDay(props.messages, { newFrom: props.newFrom, minutes: props.groupMinutes, opening: props.opening }))
const own = (message: Message): boolean => props.me !== undefined && message.from === props.me
const news = computed(() => {
  const from = props.messages.findIndex((message) => message.id === props.newFrom)
  return from < 0 ? 0 : props.messages.slice(from).filter((message) => !own(message)).length
})

// An application may build the author on every call; the same words keep the same object, so that the rows stay as they are.
let held: ReadonlyMap<string, MessageAuthor> = new Map()
const authors = computed(() => {
  const now = new Map([...new Set(props.messages.map((message) => message.from))].map((from) => {
    const author = props.authorOf(from)
    const before = held.get(from)
    return [from, before && JSON.stringify(before) === JSON.stringify(author) ? before : author] as const
  }))
  return (held = now)
})

const minute = useNow()
const today = computed(() => dayOf(minute.value))
const yesterday = computed(() => {
  const date = new Date(`${today.value}T12:00`)
  date.setDate(date.getDate() - 1)
  return dayOf(date)
})
function dayName(key: string): string {
  if (key === today.value) return t('ui.messageToday')
  if (key === yesterday.value) return t('ui.messageYesterday')
  const year = key.slice(0, 4) === today.value.slice(0, 4) ? undefined : 'numeric' as const
  return new Intl.DateTimeFormat(locale.value, { weekday: 'long', day: 'numeric', month: 'long', year }).format(new Date(`${key}T12:00`))
}
/** Two who talk today need no line that says so. */
const plain = computed(() => props.turns && days.value.length === 1 && days.value[0]!.key === today.value)
</script>

<template>
  <div v-for="day in days" :key="day.key" class="ui-messages__day" :data-plain="plain || undefined" :data-new="day.parts[0]?.news || undefined">
    <p class="ui-messages__date ui-messages__date--passing" aria-hidden="true"><span>{{ dayName(day.key) }}</span></p>
    <p class="ui-messages__date"><time :datetime="day.key">{{ dayName(day.key) }}</time></p>
    <template v-for="part in day.parts" :key="part.news ? 'news' : 'rows'">
      <div v-if="part.news" class="ui-messages__news" data-news data-messages-line>
        <span>{{ t('ui.messagesNew', { n: news }, news) }}</span>
        <Button size="sm" variant="ghost" @click="emit('read')">{{ t('ui.messagesRead') }}</Button>
      </div>
      <MessageRows :rows="part.rows" :authors="authors" :me="me" :turns="turns" :has-actions="hasActions" :can-recall="canRecall" @retry="emit('retry', $event)" @recall="emit('recall', $event)">
        <template #author="scope"><slot name="author" v-bind="scope">{{ scope.author.name }}</slot></template>
        <template #text="scope"><slot name="text" v-bind="scope">{{ scope.message.text }}</slot></template>
        <template #extras="scope"><slot name="extras" v-bind="scope" /></template>
        <template #actions="scope"><slot name="actions" v-bind="scope" /></template>
      </MessageRows>
    </template>
  </div>
</template>

<style scoped src="./MessageDays.css"></style>
