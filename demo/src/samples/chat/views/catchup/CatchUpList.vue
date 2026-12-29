<script setup lang="ts">
// The list of the start view: what needs you with the reason, what you follow, and what else has news.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from '../../../../../../ui/Avatar/Avatar.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import ItemList from '../../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ItemPulls } from '../../../../../../ui/ItemList/items'
import Tabs, { type TabItem } from '../../../../../../ui/Tabs/Tabs.vue'
import { dueOf, isAnswered } from '../../derive/catchup'
import { laterTimes } from '../../derive/later'
import PlaceSign from '../../parts/PlaceSign.vue'
import type { Loading } from '../../server'
import { addressOf } from '../../places'
import { state } from '../../state'
import { lines } from '../../store'
import type { Id } from '../../types'
import { useWords } from '../../words'
import EntryLines from './EntryLines.vue'
import { useLines, type Row } from './lines'
import type { Tab, Triage } from './triage'

const props = defineProps<{ triage: Triage; loading: Loading; /** Nothing is there yet. */ waits: boolean; /** The list has the screen for itself: a phone. */ alone: boolean }>()
const emit = defineEmits<{ write: [] }>()
const { t } = useI18n()
const words = useWords()
const { ofEntry, ofFollowing } = useLines()
const { tab, forYou, later, entries, followed, rest, open } = props.triage
/** So many still need something; one that was answered stays until one is done with it. */
const needs = computed(() => forYou.value.filter((entry) => !isAnswered(entry)).length)
const title = computed(() => (needs.value === 0 && forYou.value.length > 0 ? t('chat.catchUp.settled') : t('chat.catchUp.waiting', needs.value)))
/** Nobody has written anything yet: the first channel is where one begins. */
const first = computed(() => (Object.keys(state.messages).length === 0 ? lines.value[0]?.conversation.id : undefined))

const tabs = computed<TabItem[]>(() => [
  { value: 'waiting', label: t('chat.catchUp.tabs.waiting') },
  { value: 'later', label: t('chat.catchUp.tabs.later'), ...(later.value.length > 0 && !props.waits ? { count: later.value.length } : {}) },
  { value: 'done', label: t('chat.catchUp.tabs.done') },
])

/** Why the list is empty, and what comes next. */
const nothing = computed(() => {
  if (tab.value !== 'waiting') return t(`chat.catchUp.${tab.value}EmptyText`)
  const next = later.value.find(({ item }) => item.until !== undefined)
  if (next !== undefined) return t('chat.catchUp.nextBackIn', { name: next.person.name, place: words.where(next.place.conversation), when: words.at(next.item.until!) })
  return Object.keys(state.messages).length === 0 ? t('chat.catchUp.emptyWorkspace') : undefined
})
const groups = computed<ItemGroup<Row>[]>(() => (tab.value === 'waiting'
  ? [
      { id: 'waiting', label: t('chat.catchUp.forYou'), count: false, items: entries.value.map(ofEntry), empty: nothing.value },
      { id: 'followed', label: t('chat.catchUp.following'), count: false, items: followed.value.map(ofFollowing) },
      { id: 'others', label: t('chat.catchUp.others', rest.value.length), count: false, folds: true, items: rest.value.map(ofFollowing) },
    ]
  : [{ id: tab.value, label: '', items: entries.value.map(ofEntry), empty: nothing.value }]))
const folded = ref(['others'])

/** Another row is the open one. ItemList says so just before it says that it was pressed. */
let another = false
function choose(id: string | null | undefined): void {
  another = true
  queueMicrotask(() => { another = false })
  props.triage.choose(id ?? undefined)
}
/** A press on the open row leads into the answer. */
const press = (): void => { if (!another) emit('write') }
/** On a phone a finger pulls a row that waits aside: to the right to be done with it, to the left to have it back in an hour, or before its answer is due. */
function pulls({ id }: Row): ItemPulls | undefined {
  const waiting = tab.value === 'waiting' ? forYou.value.find((entry) => entry.id === id) : undefined
  if (waiting === undefined) return undefined
  const next = laterTimes(words.now(), dueOf(waiting))[0]
  return {
    // What asks for an answer is done with the answer.
    ...(waiting.reason.kind === 'decide' ? {} : { right: { label: t('chat.item.done'), icon: 'check', run: () => props.triage.finish(id) } }),
    ...(next === undefined ? {} : { left: { label: next.kind === 'in1h' ? t('chat.item.hour') : words.clock(next.at), icon: 'clock', run: () => props.triage.snooze(id, next.at) } }),
  }
}

const list = useTemplateRef<{ focus(id?: Id): void }>('list')
defineExpose({
  /** The rows one can go to, in the order of the screen. */
  ids: (): Id[] => groups.value.flatMap(({ id, items }) => (folded.value.includes(id) ? [] : items.map((row) => row.id))),
  focusRow: (id: Id | undefined): void => list.value?.focus(id),
})
</script>

<template>
  <section class="list" :aria-label="t('chat.nav.catchUp')">
    <header class="head">
      <h1 class="ui-display">{{ waits ? t('chat.nav.catchUp') : title }}</h1>
      <Tabs :items="tabs" :model-value="tab" size="sm" :label="t('chat.catchUp.tabs.label')" @update:model-value="triage.chooseTab($event as Tab)" />
    </header>
    <div class="rows">
      <ItemList
        ref="list" v-model:folded="folded" class="items" :label="t('chat.catchUp.list')" :level="2" :of="`${state.workspace} ${tab}`" :groups="waits ? [] : groups" :model-value="open ?? null" :follow="!alone" :pulls="alone ? pulls : undefined"
        :loading="loading.state.value === 'loading'" :loading-rows="5" :error="loading.state.value === 'failed' ? t('chat.catchUp.failed') : undefined" @retry="loading.retry" @update:model-value="choose" @open="press"
      >
        <template #lead="{ item }"><Avatar v-if="'face' in item.sign" :name="item.sign.face" size="sm" /><PlaceSign v-else :place="item.sign.place" size="md" /></template>
        <template #text="{ item }"><EntryLines :row="item" /></template>
        <template #groupEnd="{ group }"><Button v-if="group.id === 'others'" size="sm" variant="ghost" data-action="markRead" @click="triage.markRead(rest)">{{ t('chat.catchUp.othersRead') }}</Button></template>
      </ItemList>
      <Button v-if="first && tab === 'waiting'" class="first" :to="addressOf({ conversation: first })">{{ t('chat.talk.write', { name: words.where(first) }) }}</Button>
    </div>
  </section>
</template>

<style scoped>
.list { display: flex; flex-direction: column; min-width: 0; height: 100%; min-height: 0; }
.head { flex: none; display: grid; gap: var(--ui-space-2); padding: var(--ui-space-4) var(--ui-page-p) 0; }
h1 { margin: 0; font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
.rows { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.items { --ui-row-py: var(--ui-space-3); padding-block: var(--ui-space-1) var(--ui-space-6); }
/* On the line of the sentence that says why nothing stands here. */
.first { margin-inline: var(--ui-page-p); }
/* A face is as wide as the icon of a place, so that all names stand under each other. */
.items :deep(.ui-item__lead) { width: 1.75rem; }
</style>
