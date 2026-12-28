<script setup lang="ts" generic="Message extends ListMessage">
// MessageRows: the rows of one day of a MessageList. A component of its own because v-memo needs
// a v-for that stands in no other: with it a message that comes in draws one row, not a thousand.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MessageRow from './MessageRow.vue'
import type { ListMessage, MessageAuthor, Row } from './rows'

defineProps<{
  rows: readonly Row<Message>[]
  authors: ReadonlyMap<string, MessageAuthor>
  me: string | undefined
  turns: boolean
  /** How many are new, for the line above the first of them. */
  news: number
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
const { locale } = useI18n()
// One formatter for all: a new one per message is most of the work of a long list.
const clock = computed(() => new Intl.DateTimeFormat(locale.value, { timeStyle: 'short' }))
</script>

<template>
  <MessageRow
    v-for="{ message, first, news: begins } in rows" :key="message.id" v-memo="[message, first, begins && news, authors.get(message.from), me, turns, hasActions, canRecall, clock]"
    :message="message" :first="first" :news="begins && news" :author="authors.get(message.from)!" :own="me !== undefined && message.from === me" :turns="turns" :time="clock.format(new Date(message.at))"
    :has-actions="hasActions" :can-recall="canRecall" @read="emit('read')" @retry="emit('retry', message.id)" @recall="emit('recall', message.id)"
  >
    <template #author="scope"><slot name="author" v-bind="scope">{{ scope.author.name }}</slot></template>
    <template #text="scope"><slot name="text" v-bind="scope">{{ scope.message.text }}</slot></template>
    <template #extras="scope"><slot name="extras" v-bind="scope" /></template>
    <template #actions="scope"><slot name="actions" v-bind="scope" /></template>
  </MessageRow>
</template>
