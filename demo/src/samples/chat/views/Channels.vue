<script setup lang="ts">
// Every channel one may read: who is in it and what was said there last, before one comes in. The search
// finds a channel by name, by what it is about, and by a word that somebody wrote in it.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Table, { type TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs, { type TabItem } from '../../../../../ui/Tabs/Tabs.vue'
import { channelName } from '../commands/channels'
import { rulesOf } from '../commands/settings'
import { placeOf } from '../derive/places'
import { listIcons, placeIcon } from '../marks'
import Marked from '../parts/Marked.vue'
import NewSection from '../parts/NewSection.vue'
import { useRoomActs } from '../parts/roomActs'
import { addressOf } from '../places'
import { useLoading } from '../server'
import { state } from '../state'
import type { Message } from '../types'
import { useWords } from '../words'
import NewChannel from './channels/NewChannel.vue'
import { useRooms, views, type Row } from './channels/rows'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const { state: read, retry } = useLoading()
const { tab, query, looked, all, counts, sort, rows, groups, groupOf, columns, messageOf, saidBy } = useRooms()
const { join, moveUnder, menuOf, heading, headed } = useRoomActs()

const loading = computed(() => read.value === 'loading')
const failed = computed(() => (read.value === 'failed' ? t('chat.channels.failed') : undefined))
const tabs = computed<TabItem[]>(() => views.map((value) => ({ value, label: t(`chat.channels.tabs.${value}`), ...(read.value === 'ready' ? { count: counts.value[value] } : {}) })))
/** Where else the words are, when this tab has nothing. */
const elsewhere = computed(() => views.filter((view) => view !== tab.value && counts.value[view] > 0))

/** A word that was found leads to the message that says it. */
const messageLink = (message: Message): RouteLocationRaw => addressOf(placeOf(message), message.id)
const toOf = (row: Row): RouteLocationRaw => (row.by === 'said' && row.said ? messageLink(row.said) : addressOf({ conversation: row.id }))
const muted = ({ id, joined }: Row): boolean => joined && rulesOf().levels[id] === 'none'
/** What was found for the next words stands open, whatever was folded for those before. */
const folded = ref<TableKey[]>([])
watch(looked, () => { folded.value = folded.value.filter((key) => key !== 'name' && key !== 'said') })

// ---- a new one, which the address may ask for ----
const creating = computed({
  get: () => route.query['new'] !== undefined,
  set: (open) => { if (!open) { const { new: _, ...rest } = route.query; void router.replace({ query: rest }) } },
})
const create = (name = ''): void => void router.replace({ query: { ...route.query, new: name } })

// ---- keys ----
const list = useTemplateRef<HTMLElement>('list')
/** From the search into what it found. */
async function enter(event: KeyboardEvent): Promise<void> {
  if (event.isComposing) return
  event.preventDefault()
  await nextTick()
  list.value?.querySelector<HTMLElement>('tbody tr[data-key] a')?.focus()
}
</script>

<template>
  <Page data-page="chat.channels">
    <PageHeader :title="t('chat.channels.title')" :actions="[{ label: t('chat.channels.create'), icon: 'plus', primary: true, run: () => create() }]">
      <template #tabs><Tabs v-model="tab" :items="tabs" :label="t('chat.channels.tabs.label')" /></template>
    </PageHeader>

    <Input v-model="query" class="find" type="search" name="query" :aria-label="t('chat.channels.find')" :placeholder="t('chat.channels.find')" @keydown.down="enter" @keydown.enter="enter" />

    <p class="ui-visually-hidden" role="status">{{ looked !== '' && read === 'ready' ? t('chat.results.count', rows.length) : '' }}</p>

    <div ref="list">
      <Table
        v-model:sort="sort" v-model:folded="folded" class="rooms" :columns="columns" :rows="read === 'ready' ? rows : []" row-key="id" :caption="t('chat.channels.label', { workspace: state.workspaces[state.workspace]!.name })" :row-to="toOf"
        :group-by="groups && groupOf" :groups="groups" :loading="loading" :loading-rows="8" :phone-bar="false" :error="failed" @retry="retry"
      >
        <template #cell-name="{ row }">
          <span class="room">
            <Icon :name="placeIcon(row.channel)" class="sign" /><span v-if="row.channel.private" class="ui-visually-hidden">{{ t('chat.list.closed') }}</span>
            <span class="lines"><span class="name"><Marked :text="row.name" :query="looked" /><span v-if="muted(row)" class="muted" :title="t('chat.list.muted')"><Icon :name="listIcons.muted" size="sm" /><span class="ui-visually-hidden">{{ t('chat.list.muted') }}</span></span></span><span v-if="row.channel.purpose" class="about" :data-found="looked !== '' || undefined"><Marked :text="row.channel.purpose" :query="looked" /></span></span>
          </span>
        </template>
        <template #cell-text="{ row }">
          <RouterLink v-if="messageOf(row)" :to="messageLink(messageOf(row)!)" class="said" :data-found="looked !== '' || undefined" :data-joined="row.joined || undefined"><Marked :text="saidBy(row)" :query="looked" /></RouterLink>
          <span v-else class="said" :data-joined="row.joined || undefined">{{ t('chat.channels.silent') }}</span>
          <component :is="row.joined ? RouterLink : 'span'" v-if="(row.times ?? 0) > 1" class="more" v-bind="row.joined ? { to: { name: 'search', query: { q: looked, kind: 'messages', in: row.id } } } : {}">{{ t('chat.channels.more', row.times! - 1) }}</component>
        </template>
        <template #cell-people="{ row }"><span class="people" :aria-label="t('chat.channels.people', row.people)">{{ row.people }}</span></template>
        <template #cell-when="{ row }"><time v-if="row.when" :datetime="row.when" :title="words.at(row.when)">{{ words.when(row.when) }}</time></template>
        <template #actions="{ row }">
          <Button v-if="!row.joined && row.channel.archivedAt === undefined" size="sm" data-action="joinChannel" :aria-label="t('chat.channels.joinIt', { name: words.where(row.id) })" aria-keyshortcuts="J" @keydown.j.exact.prevent="join(row.id)" @click="join(row.id)">{{ t('chat.channels.join') }}</Button>
          <Menu v-else-if="menuOf(row.id).length > 0" :items="menuOf(row.id)" :label="t('ui.actionsFor', { row: words.where(row.id) })" />
        </template>
        <template #empty>
          <EmptyState v-if="looked !== '' && all.length === 0" :title="t('chat.channels.none', { query: looked })" :description="t('chat.channels.noneText')">
            <template v-if="channelName(looked)" #action><Button @click="create(looked)"><template #icon><Icon name="plus" /></template>{{ t('chat.channels.noneCreate', { name: channelName(looked) }) }}</Button></template>
          </EmptyState>
          <EmptyState v-else-if="looked !== ''" :title="t('chat.channels.noneIn', { query: looked })" :description="t('chat.channels.noneInText', { tabs: elsewhere.map((view) => t(`chat.channels.tabs.${view}`)).join(', ') })">
            <template #action><Button @click="tab = elsewhere[0]!">{{ t(`chat.channels.tabs.${elsewhere[0]}`) }}</Button></template>
          </EmptyState>
          <EmptyState v-else-if="tab === 'archived'" kind="all-clear" :title="t('chat.channels.noneArchived')" :description="t('chat.channels.noneArchivedText')" />
          <EmptyState v-else kind="first-use" :title="t('chat.channels.noneYet')" :description="t('chat.channels.noneYetText')"><template #action><Button @click="create()">{{ t('chat.channels.create') }}</Button></template></EmptyState>
        </template>
      </Table>
    </div>

    <NewChannel v-model="creating" :named="String(route.query['new'] ?? '')" />
    <NewSection v-model="headed" :channel="heading" :move="moveUnder" />
  </Page>
</template>

<style scoped>
.find { max-width: 28rem; }
/* A row on its way is as high as one with a name and a purpose. */
.rooms :deep(tr.ui-table__waiting) { --ui-table-row-min: calc(2lh + 2 * var(--ui-row-py)); min-height: 4rem; }
.room { display: flex; gap: var(--ui-space-3); min-width: 0; white-space: normal; }
.sign { flex: none; margin-block-start: calc((1lh - var(--ui-icon-md)) / 2); color: var(--ui-muted); }
/* Its line is that of the name, not of the sign: on a phone the time across from it stands on it. */
.lines { min-width: 0; align-self: baseline; }
.name { display: block; font-weight: var(--ui-weight-medium); }
.muted { display: inline-block; margin-inline-start: var(--ui-space-2); color: var(--ui-muted); vertical-align: middle; line-height: 1; }
/* A box of its own in the line: the underline of the link stays with the name. Two lines tell one project from the other. */
.about { display: -webkit-inline-box; max-width: 100%; vertical-align: top; overflow: hidden; color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); white-space: normal; text-wrap: pretty; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
/* Two lines, as the name and the purpose have. */
.said { display: -webkit-box; overflow: hidden; color: var(--ui-ink-2); font-size: var(--ui-text-sm); white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
/* The word one looked for is never the part that is cut. */
:is(.said, .about)[data-found] { -webkit-line-clamp: 3; line-clamp: 3; }
a:is(.said, .more) { text-decoration: none; }
@media (hover: hover) { a:is(.said, .more):hover { color: var(--ui-link); text-decoration: underline; } }
/* A finger has the whole row, which leads to the channel. */
@media (pointer: coarse) { a:is(.said, .more) { pointer-events: none; } }
.more { color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* The purpose takes the room its column has and asks for none, or it would push the actions out of a narrow table. */
@container (min-width: 34.01rem) { .lines { flex: 1; } .about { width: 0; min-width: 100%; } }
/* Under the name, where a phone has no columns. */
@container (max-width: 34rem) {
  :is(.said, .more) { margin-inline-start: calc(var(--ui-icon-md) + var(--ui-space-3)); }
  .more { display: block; }
  /* The list has those one is in; of the others it tells whether they are worth it. */
  .said[data-joined]:not([data-found]) { display: none; }
  time { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
}
.people { font-variant-numeric: tabular-nums; }
</style>
