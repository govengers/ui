<script setup lang="ts">
// The conversations of the last days, one's own and those of colleagues, found by what was written in them.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup } from '../../../../../ui/ItemList/items'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import type { Id } from '../model'
import AgentMark from '../parts/AgentMark.vue'
import { useWords } from '../parts/words'
import { linkTo } from '../routes'
import { threadRows } from '../rules/chat'
import { you } from '../rules/runs'
import { get } from '../rules/tables'
import { useStore, type Reading } from '../store'
import type { Chat } from './useChat'

const props = defineProps<{ chat: Chat; reading: Reading; /** Nothing stands beside it: it heads the page. */ alone: boolean }>()
const emit = defineEmits<{ /** One was pressed or opened with Enter; not when an arrow key went over it. */ open: [] }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { state } = useStore()
const { now, name, time, date } = useWords()
/** In the address, as on the Desk. */
const search = computed({
  get: () => String(route.query['find'] ?? ''),
  set: (text) => void router.replace({ query: { ...route.query, find: text === '' ? undefined : text } }),
})

const agentOf = (thread: Id) => get(state.value, 'agents', get(state.value, 'threads', thread).agent)
const current = computed(() => (props.alone ? null : props.chat.thread.value?.id ?? null))
// What stands open beside the list is being read: its row does not turn bold for the second until it counts as seen.
const groups = computed<ItemGroup[]>(() => threadRows(state.value, now.value.getTime(), search.value).map(({ key, rows }) => ({
  id: key, label: t(`agents.chat.list.${key}`), count: false,
  items: rows.map(({ thread, unread, answering, paused, passage }) => ({
    id: thread.id, title: thread.title, end: key === 'before' ? date(thread.at) : time(thread.at), unread: unread && thread.id !== current.value, to: props.chat.toThread(thread.id, !props.alone, passage?.message),
    text: passage?.text ?? [...thread.people.filter((id) => id !== you(state.value)).map((id) => name(id)), agentOf(thread.id).name].join(', '), ...(answering ? { note: t(paused ? 'agents.state.paused' : 'agents.chat.list.answering') } : {}),
  })),
})))
/** The way of a row, for the keys that walk through the list. */
const wayTo = (id: Id): RouteLocationRaw => groups.value.flatMap(({ items }) => items).find((each) => each.id === id)?.to ?? props.chat.toThread(id, true)
const some = computed(() => state.value.threads.length > 0)
const find = useTemplateRef<InstanceType<typeof Input>>('find')
/** The conversation beside it says the same as an alert, with the way to try again: here it is a quiet line then. One that begins says nothing of it. */
const tells = computed(() => props.alone || props.chat.beginning.value)
defineExpose({ find: () => find.value?.focus() })
</script>

<template>
  <PaneHead :title="t('agents.nav.chat')" :level="alone ? 1 : 2">
    <template #actions><Button size="sm" :to="linkTo('chat.thread', { id: 'new' })!"><template #icon><Icon name="plus" /></template>{{ t('agents.chat.list.new') }}</Button></template>
  </PaneHead>
  <div v-if="some && !reading.missing.value" class="find"><Input ref="find" v-model="search" type="search" name="find" size="sm" :aria-label="t('agents.chat.list.find')" :placeholder="t('agents.chat.list.find')"><template #prefix><Icon name="search" size="sm" /></template></Input></div>
  <ItemList v-if="!reading.failed.value || tells" class="rows" :model-value="current" :label="t('agents.nav.chat')" :groups="reading.loading.value || reading.failed.value ? [] : groups" :of="search" :loading="reading.loading.value" :error="reading.failed.value ? t('agents.chat.list.failed') : undefined" :follow="!alone" @update:model-value="(id) => { if (id && !alone) void router.push(wayTo(id)) }" @open="emit('open')" @retry="reading.retry">
    <template #lead="{ item }"><AgentMark :agent="agentOf(item.id)" /></template>
    <template #empty>
      <EmptyState v-if="search" :query="search"><template #action><Button size="sm" @click="search = ''">{{ t('agents.desk.empty.clear') }}</Button></template></EmptyState>
      <p v-else class="none">{{ t('agents.chat.list.none') }}</p>
    </template>
  </ItemList>
  <p v-else class="none">{{ t('agents.chat.list.failed') }}</p>
</template>

<style scoped>
.find { padding: var(--ui-space-3) var(--ui-page-p) var(--ui-space-1); }
/* Who talks with whom is read whole: that somebody is answering goes under it. */
.rows { --ui-list-text: auto; }
.none { margin: 0; padding: var(--ui-space-3) var(--ui-page-p); color: var(--ui-muted); }
</style>
