<script setup lang="ts">
// The list of the start view: what needs you with the reason, what you follow, and what else has news.
import { computed, nextTick, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import SwipeRow from '../../../../../../ui/SwipeRow/SwipeRow.vue'
import Tabs, { type TabItem } from '../../../../../../ui/Tabs/Tabs.vue'
import type { Entry, Following } from '../../derive/catchup'
import { laterTimes } from '../../derive/later'
import { alone } from '../../room'
import type { Loading } from '../../server'
import { state } from '../../state'
import type { Id } from '../../types'
import { useWords } from '../../words'
import EntryRow from './EntryRow.vue'
import type { Tab, Triage } from './triage'

const props = defineProps<{ triage: Triage; loading: Loading }>()
const emit = defineEmits<{ write: [] }>()
const { t } = useI18n()
const words = useWords()
const { tab, forYou, later, entries, fresh, followed, rest, open } = props.triage

const tabs = computed<TabItem[]>(() => [
  { value: 'waiting', label: t('chat.catchUp.tabs.waiting') },
  { value: 'later', label: t('chat.catchUp.tabs.later'), ...(later.value.length > 0 && props.loading.state.value !== 'loading' ? { count: later.value.length } : {}) },
  { value: 'done', label: t('chat.catchUp.tabs.done') },
])
const waits = computed(() => forYou.value.length + fresh.value.length)
interface Group { key: string; label: string; rows: { id: Id; entry?: Entry; following?: Following }[] }
const groups = computed<Group[]>(() => [
  { key: 'entries', label: tab.value === 'waiting' ? t('chat.catchUp.forYou') : '', rows: entries.value.map((entry) => ({ id: entry.id, entry })) },
  ...(tab.value === 'waiting' ? [{ key: 'followed', label: t('chat.catchUp.following'), rows: followed.value.map((following) => ({ id: following.id, following })) }] : []),
].filter(({ rows }) => rows.length > 0))

/** Why the list is empty, and what comes next. */
const nothing = computed(() => {
  if (entries.value.length > 0) return ''
  if (tab.value === 'later') return t('chat.catchUp.laterEmptyText')
  if (tab.value === 'done') return t('chat.catchUp.doneEmptyText')
  const next = later.value.find(({ item }) => item.until !== undefined)
  if (next !== undefined) return t('chat.catchUp.nextBackIn', { name: next.person.name, place: words.where(next.place.conversation), when: words.at(next.item.until!) })
  return Object.keys(state.messages).length === 0 ? t('chat.catchUp.emptyWorkspace') : ''
})

function press(id: Id, event: MouseEvent): void {
  // A second Enter on the open row leads into the answer.
  if (id === open.value && event.detail === 0) emit('write')
  else props.triage.choose(id)
}

const list = useTemplateRef<HTMLElement>('list')
defineExpose({
  /** The rows in the order of the screen. */
  ids: (): Id[] => [...list.value?.querySelectorAll<HTMLElement>('[data-row]') ?? []].filter((row) => row.closest('details:not([open])') === null).map((row) => row.dataset['row']!),
  focusRow: async (id: Id | undefined): Promise<void> => {
    await nextTick()
    list.value?.querySelector<HTMLElement>(`[data-row="${id}"]`)?.focus()
  },
})
</script>

<template>
  <section class="list" :aria-label="t('chat.nav.catchUp')">
    <header class="head">
      <h1 class="ui-display">{{ loading.state.value === 'loading' ? t('chat.nav.catchUp') : t('chat.catchUp.waiting', waits) }}</h1>
      <Tabs :items="tabs" :model-value="tab" size="sm" :label="t('chat.catchUp.tabs.label')" @update:model-value="triage.chooseTab($event as Tab)" />
    </header>
    <div ref="list" class="rows" :aria-busy="loading.state.value === 'loading' || undefined">
      <Banner v-if="loading.state.value === 'failed'" variant="danger" class="told">{{ t('chat.catchUp.failed') }}<template #action><Button size="sm" @click="loading.retry">{{ t('ui.retry') }}</Button></template></Banner>
      <div v-if="loading.state.value === 'loading'" class="coming"><Skeleton shape="row" :count="5" /></div>
      <template v-else>
        <div v-if="fresh.length > 0 && tab === 'waiting'" class="fresh"><Button size="sm" @click="triage.showFresh"><template #icon><Icon name="arrow-up" /></template>{{ t('chat.catchUp.oneNew', fresh.length) }}</Button></div>
        <p v-if="nothing" class="nothing">{{ nothing }}</p>
        <section v-for="group in groups" :key="group.key" class="group">
          <h2 v-if="group.label">{{ group.label }}</h2>
          <TransitionGroup name="ui-list" tag="ul">
            <template v-for="{ id, entry, following } in group.rows" :key="id">
              <SwipeRow
                v-if="entry && alone && tab === 'waiting'" class="pulled" :label="entry.person.name"
                :right="{ label: t('chat.item.done'), icon: 'check', action: 'finishItem', run: () => triage.finish(id) }"
                :left="{ label: t('chat.item.hour'), icon: 'clock', action: 'snoozeItem', run: () => triage.snooze(id, laterTimes(words.now())[0]!.at) }"
              >
                <EntryRow :entry="entry" timeless @press="press(id, $event)" />
                <template #end><time :datetime="entry.message.at">{{ words.when(entry.message.at) }}</time></template>
              </SwipeRow>
              <li v-else><EntryRow :entry="entry" :following="following" :current="id === open" @press="press(id, $event)" /></li>
            </template>
          </TransitionGroup>
        </section>
        <details v-if="tab === 'waiting' && rest.length > 0" class="others">
          <summary><Icon name="chevron-right" size="sm" />{{ t('chat.catchUp.others', rest.length) }}</summary>
          <ul>
            <li v-for="following in rest" :key="following.id">
              <EntryRow :following="following" :current="following.id === open" @press="press(following.id, $event)" />
            </li>
          </ul>
          <Button size="sm" variant="ghost" data-action="markRead" @click="triage.markRead(rest)">{{ t('chat.catchUp.othersRead', { all: rest.length }, Math.min(rest.length, 3) - 1) }}</Button>
        </details>
      </template>
    </div>
  </section>
</template>

<style scoped>
.list { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.head { flex: none; display: grid; gap: var(--ui-space-2); padding: var(--ui-space-4) var(--ui-space-5) 0; }
h1 { margin: 0; font-size: var(--ui-text-xl); line-height: var(--ui-leading-tight); }
.rows { flex: 1; min-height: 0; padding: var(--ui-space-3) var(--ui-space-2) var(--ui-space-6); overflow-y: auto; overscroll-behavior: contain; }
.group + .group, .others { margin-block-start: var(--ui-space-5); }
h2, summary, .nothing { padding-inline: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
h2 { margin: 0 0 var(--ui-space-1); font-family: inherit; font-weight: var(--ui-weight-medium); letter-spacing: normal; }
ul { position: relative; margin: 0; padding: 0; list-style: none; }
li { width: 100%; }
/* On a phone a row is pulled aside; the link reaches to the edges of the row. */
.pulled { --ui-swipe-row-ground: var(--ui-bg); }
.pulled :deep([data-row]) { margin: calc(var(--ui-space-3) * -1) 0 calc(var(--ui-space-3) * -1) calc(var(--ui-space-3) * -1); padding-inline-end: 0; }
time { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; line-height: var(--ui-leading-tight); }
.told { margin: 0 var(--ui-space-2) var(--ui-space-3); }
.coming { padding: var(--ui-space-3); }
/* It lies over the line of the heading: nothing under the pointer moves when it comes. */
.fresh { position: sticky; inset-block-start: 0; z-index: 1; display: grid; justify-items: center; height: 0; }
.fresh > * { margin-block-start: calc(var(--ui-space-1) * -1); box-shadow: var(--ui-shadow-sm); }
.nothing { max-width: var(--ui-measure); margin: var(--ui-space-2) 0 var(--ui-space-4); }
summary { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-control-h); border-radius: var(--ui-radius-control); list-style: none; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary :deep(.ui-icon) { transition: rotate var(--ui-duration-fast) var(--ui-ease); }
.others[open] summary :deep(.ui-icon) { rotate: 90deg; }
@media (hover: hover) { summary:hover { color: var(--ui-ink); } }
@media (pointer: coarse) { summary { min-height: var(--ui-touch-min); } }
</style>
