<script setup lang="ts">
// "Who outside can still see our papers?" The answer is a name: every link by whom it is for, with the
// page they see, whether they have looked, and when it ends; the one that ends first stands on top. One
// opens beside the list with its address.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import { useNow } from '../../../../../ui/now'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { dayOf, daysBetween, plusDays } from '../model/time'
import type { Id } from '../model/types'
import DocumentCell from '../parts/DocumentCell.vue'
import { useWords } from '../words'
import { live, type ShownShare } from '../world'
import ExtendDialog from './ExtendDialog.vue'
import ShareDialog from './ShareDialog.vue'
import ShareRecord from './ShareRecord.vue'
import { useShareActs } from './useShareActs'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const acts = useShareActs()
const now = useNow('minute')

// ---- which ones ----
const kinds = ['active', 'ended'] as const
const kind = computed(() => kinds.find((each) => each === route.query['tab']) ?? 'active')
const head = useLive(live.sharing)
const tabs = computed(() => kinds.map((value) => ({ value, label: t(`documents.sharing.tabs.${value}`), to: { query: value === 'active' ? {} : { tab: value } }, ...(head.data.value === undefined ? {} : { count: head.data.value[value] }) })))
/** Two days before it ends somebody should know: they may still need it. */
const soon = (day: string): boolean => day <= plusDays(dayOf(now.value.getTime()), 2)
const subtitle = computed(() => {
  const { documents = 0, active = 0 } = head.data.value ?? {}
  return documents === 0 ? undefined : t('documents.sharing.seen', { n: documents, links: t('documents.sharing.links', { n: active }, active) }, documents)
})
/** One of them ends so soon that what can be done about it stands beside the day, and comes before a new one. */
const pressing = computed(() => head.data.value?.next != null && soon(head.data.value.next.ends))
/** Nothing was ever shared: there is nothing to choose between and nothing in a table. */
const never = computed(() => head.data.value?.active === 0 && head.data.value.ended === 0)
const filter = computed(() => ({ where: { and: [{ field: 'active', op: 'eq', value: kind.value === 'active' }] } }) as never)
const columns = computed((): TableColumn[] => {
  const label = (key: string): string => t(`documents.sharing.column.${key}`)
  return [
    { key: 'forWhom', label: label('who') },
    { key: 'lastOpened', label: label('last'), width: '10rem', sortable: 'desc', kind: 'date', from: 40 },
    kind.value === 'active' ? { key: 'ends', label: label('ends'), width: pressing.value ? '15rem' : '7.5rem', sortable: true, kind: 'date', phone: 'figure' } : { key: 'endedOn', label: label('ended'), width: '9rem', sortable: 'desc', kind: 'date', phone: 'figure' },
  ]
})
/** A handful is seen at once: the search comes with more than that, or with an address that has one. */
const many = computed(() => (head.data.value?.active ?? 0) + (head.data.value?.ended ?? 0) > 12 || route.query['search'] !== undefined)
/** After a week the day is enough. */
const looked = (at: string): string => (daysBetween(dayOf(at), dayOf(now.value.getTime())) > 6 ? words.value.near(dayOf(at)) : words.value.since(at))
/** The same as a line, where the column has no room. */
const seen = ({ lastOpened }: ShownShare): string => (lastOpened === null ? t('documents.sharing.noVisits') : t('documents.sharing.seenLast', { when: looked(lastOpened) }))
/** What keeps it from the rest of the world; a link that anybody may open and save says nothing. */
const guard = ({ password, download }: ShownShare): string | undefined => (password !== null || !download ? t(`documents.sharing.guard.${password === null ? 'read' : download ? 'password' : 'both'}`) : undefined)
const defaultSort = computed(() => (kind.value === 'active' ? { key: 'ends', direction: 'asc' as const } : { key: 'endedOn', direction: 'desc' as const }))

// ---- the open one ----
const list = useTemplateRef('list')
const open = ref<TableKey | null>(null)
const current = computed(() => list.value?.walk.row as ShownShare | undefined)
watch(kind, () => { open.value = null })

// ---- what can be done ----
const making = ref(false)
const again = ref<ShownShare>()
function make(share?: ShownShare): void {
  again.value = share
  making.value = true
}
/** The new link opens beside the list when the dialog is closed, among those that are active. */
const made = ref<Id>()
watch(making, (is) => {
  if (is || made.value === undefined) return
  void router.replace({ query: { ...route.query, tab: undefined, item: made.value } })
  made.value = undefined
})
const extending = ref(false)
const longer = ref<ShownShare>()
function extend(share: ShownShare): void {
  longer.value = share
  extending.value = true
}
function menuOf(share: ShownShare): MenuItem[] {
  // What was destroyed cannot be shared again.
  if (!share.active) return share.items.length === 0 ? [] : [{ label: t('documents.sharing.act.again'), icon: 'refresh-cw', run: () => make(share) }]
  return [
    { label: t('documents.sharing.act.copy'), icon: 'link', run: () => void acts.copy(share) },
    { label: t('documents.sharing.act.see'), icon: 'eye', to: acts.previewOf(share) },
    { label: t('documents.sharing.act.extend'), icon: 'calendar', action: 'extendShareLink', run: () => extend(share) },
    ...(share.outdated.length > 0 ? [{ label: t('documents.sharing.act.current'), icon: 'copy' as const, action: 'shareCurrentVersion', run: () => void acts.shareCurrent(share) }] : []),
    { label: t('documents.sharing.act.end'), icon: 'ban', action: 'revokeShareLink', danger: true, run: () => void acts.end(share) },
  ]
}
/** The same on both tabs and before the rows are here: what presses stands beside its day, and this one does not change with it. */
const actions = computed<PageAction[]>(() => (never.value ? [] : [{ label: t('documents.sharing.new'), icon: 'plus', run: () => make() }]))
useShortcuts(() => t('documents.sharing.title'), () => [
  { keys: 'v', label: t('documents.sharing.keys.see'), run: () => void router.push(acts.previewOf(current.value!)), when: open.value !== null && current.value?.active === true },
  { keys: 'l', label: t('documents.sharing.keys.extend'), run: () => extend(current.value!), when: open.value !== null && current.value?.active === true },
  { keys: 'n', label: t('documents.sharing.keys.new'), run: () => make() },
])
</script>

<template>
  <Page data-page="sharing">
    <PageHeader :title="t('documents.sharing.title')" :subtitle="subtitle" :loading="head.loading.value && 'subtitle'" :expected="t('documents.sharing.seen', { n: 10, links: t('documents.sharing.links', { n: 5 }, 5) }, 10)" :actions="actions">
      <template v-if="!never" #tabs><Tabs :items="tabs" :model-value="kind" :label="t('documents.sharing.title')" /></template>
    </PageHeader>

    <EmptyState v-if="never" kind="first-use" :title="t('documents.sharing.empty')" :description="t('documents.sharing.emptyText')"><template #action><Button variant="primary" @click="make()"><template #icon><Icon name="plus" /></template>{{ t('documents.sharing.new') }}</Button></template></EmptyState>
    <DetailDrawer v-else v-model="open" :walk="list?.walk" :item="current" :target="live['shares.item']" :title="(row) => row.forWhom" :gone="t('documents.sharing.gone')" sync-query>
      <template #list>
        <SearchTable :key="kind" ref="list" v-model:open="open" :target="live.shares" :filter="filter" :columns="columns" row-key="id" :default-sort="defaultSort" :row-actions="menuOf"
          :searchable="many" :search-label="t('documents.sharing.search')" :caption="t('documents.sharing.title')" :noun="(n) => t('documents.sharing.noun', n)" :known-total="head.data.value?.[kind]" sync-query>
          <template #cell-forWhom="{ row }">
            <DocumentCell large :pile="row.items.length > 1" :page="row.items[0]?.page" :title="row.forWhom" :note="row.items.length > 1 ? t('documents.sharing.several', { title: row.title, n: row.items.length }) : row.title"><span v-if="guard(row)" class="guard"><Icon name="lock" size="sm" />{{ guard(row) }}</span><span v-if="row.active" class="seen">{{ seen(row) }}</span></DocumentCell>
          </template>
          <template #cell-lastOpened="{ row }">
            <template v-if="row.lastOpened"><time :datetime="row.lastOpened" :title="words.when(row.lastOpened)">{{ words.capital(looked(row.lastOpened)) }}</time><span v-if="row.opened > 1" class="times">{{ t('documents.sharing.times', { n: row.opened }, row.opened) }}</span></template>
            <span v-else class="never">{{ t('documents.sharing.never') }}</span>
          </template>
          <template #cell-ends="{ row }"><span class="ends"><span :class="{ soon: soon(row.ends) }">{{ words.until(row.ends) }}</span><Button v-if="soon(row.ends) && open !== row.id" class="more" size="sm" variant="primary" data-action="extendShareLink" @click.stop="extend(row)">{{ t('documents.sharing.act.extend') }}</Button></span></template>
          <template #cell-endedOn="{ row }">{{ words.until(row.endedOn!) }}<span v-if="row.revokedAt" class="times">{{ t('documents.sharing.revoked') }}</span></template>
          <template #empty="{ search, clear }">
            <EmptyState v-if="search" kind="filtered" :query="search"><template #action><Button @click="clear">{{ t('ui.clearSearch') }}</Button></template></EmptyState>
            <EmptyState v-else-if="kind === 'active'" kind="all-clear" :title="t('documents.sharing.empty')" :description="t('documents.sharing.emptyText')" />
            <EmptyState v-else kind="all-clear" :title="t('documents.sharing.emptyEnded')" />
          </template>
        </SearchTable>
      </template>

      <template #status="{ item }"><Badge v-if="!item.active" variant="neutral">{{ t('documents.sharing.column.ended') }}</Badge></template>
      <template #default="{ item }"><ShareRecord :share="item" /></template>
      <template #actions="{ item }">
        <template v-if="item.active">
          <Button class="end" variant="ghost" data-action="revokeShareLink" @click="acts.end(item)">{{ t('documents.sharing.act.end') }}</Button>
          <Button data-action="extendShareLink" :variant="soon(item.ends) ? 'primary' : 'secondary'" @click="extend(item)">{{ t('documents.sharing.act.extend') }}</Button>
        </template>
        <Button v-else-if="item.items.length > 0" @click="make(item)">{{ t('documents.sharing.act.again') }}</Button>
      </template>
    </DetailDrawer>

    <ShareDialog v-model="making" :documents="again?.items.map(({ id, title }) => ({ id, title }))" :like="again" @shared="made = $event" />
    <ExtendDialog v-if="longer" v-model="extending" :share="longer" />
  </Page>
</template>

<style scoped>
.times, .never { color: var(--ui-ink-2); }
.times { display: block; font-size: var(--ui-text-sm); }
/* On a phone the open link has the Button. */
.ends { display: flex; align-items: center; gap: var(--ui-space-3); }
@container (max-width: 39.99rem) { .more { display: none; } }
@media print { .more { display: none; } }
/* What the column says stands under the name where there is no room for a column. */
.seen { color: var(--ui-ink-2); font-weight: 400; font-size: var(--ui-text-sm); white-space: normal; }
@container (min-width: 40rem) { .seen { display: none; } }
/* Far from the one that gives more. */
.end { margin-inline-end: auto; }
.soon { color: var(--ui-warning-ink); font-weight: var(--ui-weight-medium); }
.guard { display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-ink-2); font-weight: 400; font-size: var(--ui-text-sm); white-space: normal; }
</style>
