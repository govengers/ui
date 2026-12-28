<script setup lang="ts">
// "Who outside can still see our papers?" Every link with whom it is for, whether they have looked, and
// when it ends; the one that ends first stands on top. One opens beside the list with its address.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import { useNow } from '../../../../../ui/now'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { dayOf, plusDays } from '../model/time'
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
  const { documents = 0, next } = head.data.value ?? {}
  if (documents === 0) return undefined
  return [t('documents.sharing.seen', { n: documents }, documents), next && soon(next.ends) ? t('documents.sharing.soon', { who: next.forWhom, day: words.value.near(next.ends) }) : ''].filter(Boolean).join(' ')
})
const filter = computed(() => ({ where: { and: [{ field: 'active', op: 'eq', value: kind.value === 'active' }] } }) as never)
const columns = computed((): TableColumn[] => {
  const label = (key: string): string => t(`documents.sharing.column.${key}`)
  return [
    { key: 'title', label: label('what') },
    { key: 'forWhom', label: label('who'), wrap: true, width: '34%', from: 40 },
    { key: 'lastOpened', label: label('last'), width: '10rem', sortable: 'desc', from: 50 },
    kind.value === 'active' ? { key: 'ends', label: label('ends'), width: '7.5rem', sortable: true, phone: 'figure' } : { key: 'endedOn', label: label('ended'), width: '9rem', sortable: 'desc', phone: 'figure' },
  ]
})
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
  if (!share.active) return [{ label: t('documents.sharing.act.again'), icon: 'refresh-cw', run: () => make(share) }]
  return [
    { label: t('documents.sharing.act.copy'), icon: 'link', run: () => void acts.copy(share) },
    { label: t('documents.sharing.act.see'), icon: 'eye', to: acts.previewOf(share) },
    { label: t('documents.sharing.act.extend'), icon: 'calendar', action: 'extendShareLink', run: () => extend(share) },
    ...(share.outdated.length > 0 ? [{ label: t('documents.sharing.act.current'), icon: 'copy' as const, action: 'shareCurrentVersion', run: () => void acts.shareCurrent(share) }] : []),
    { label: t('documents.sharing.act.end'), icon: 'ban', action: 'revokeShareLink', danger: true, run: () => void acts.end(share) },
  ]
}
const actions = computed<PageAction[]>(() => [{ label: t('documents.sharing.new'), icon: 'plus', primary: true, run: () => make() }])
useShortcuts(() => t('documents.sharing.title'), () => [
  { keys: 'v', label: t('documents.sharing.keys.see'), run: () => void router.push(acts.previewOf(current.value!)), when: open.value !== null && current.value?.active === true },
  { keys: 'l', label: t('documents.sharing.keys.extend'), run: () => extend(current.value!), when: open.value !== null && current.value?.active === true },
  { keys: 'n', label: t('documents.sharing.keys.new'), run: () => make() },
])
</script>

<template>
  <Page data-page="sharing">
    <PageHeader :title="t('documents.sharing.title')" :subtitle="subtitle" :actions="actions">
      <template v-if="head.loading.value" #subtitle><Skeleton width="min(24rem, 100%)" /></template>
      <template #tabs><Tabs :items="tabs" :model-value="kind" :label="t('documents.sharing.title')" /></template>
    </PageHeader>

    <DetailDrawer v-model="open" :walk="list?.walk" :item="current" :target="live['shares.item']" :title="(row) => row.title" :gone="t('documents.sharing.gone')" sync-query>
      <template #list>
        <SearchTable :key="kind" ref="list" v-model:open="open" :target="live.shares" :filter="filter" :columns="columns" row-key="id" :default-sort="defaultSort" :row-actions="menuOf"
          searchable :search-label="t('documents.sharing.search')" :caption="t('documents.sharing.title')" :noun="(n) => t('documents.sharing.noun', n)" sync-query>
          <template #cell-title="{ row }">
            <DocumentCell :page="row.items[0]?.page" :title="row.title" :note="row.items.length > 1 ? t('documents.sharing.documents', { n: row.items.length }, row.items.length) : undefined"><span class="who">{{ row.forWhom }}</span></DocumentCell>
          </template>
          <template #cell-lastOpened="{ row }">
            <template v-if="row.lastOpened"><time :datetime="row.lastOpened">{{ words.when(row.lastOpened) }}</time><span v-if="row.opened > 1" class="times">{{ t('documents.sharing.times', { n: row.opened }, row.opened) }}</span></template>
            <span v-else class="never">{{ t('documents.sharing.never') }}</span>
          </template>
          <template #cell-ends="{ row }"><span :class="{ soon: soon(row.ends) }">{{ words.until(row.ends) }}</span></template>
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
          <Button data-action="extendShareLink" @click="extend(item)">{{ t('documents.sharing.act.extend') }}</Button>
        </template>
        <Button v-else @click="make(item)">{{ t('documents.sharing.act.again') }}</Button>
      </template>
    </DetailDrawer>

    <ShareDialog v-model="making" :documents="again?.items" :who="again?.forWhom" @shared="made = $event" />
    <ExtendDialog v-if="longer" v-model="extending" :share="longer" />
  </Page>
</template>

<style scoped>
.times, .never { color: var(--ui-ink-2); }
.times { display: block; font-size: var(--ui-text-sm); }
/* Far from the one that gives more. */
.end { margin-inline-end: auto; }
.soon { color: var(--ui-warning-ink); font-weight: var(--ui-weight-medium); }
/* Where the column for it has no room, whom it is for stands under what it is. */
.who { display: none; color: var(--ui-ink-2); font-weight: 400; font-size: var(--ui-text-sm); }
@container (max-width: 39.99rem) { .who { display: block; } }
</style>
