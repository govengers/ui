<script setup lang="ts">
// Buying in four questions: what runs low, what costs so much that somebody has to agree, what is on
// its way, and who keeps their dates. Each is a tab with its number; the sentence says what is due.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive } from '@/api/vue'
import { formatPercent } from '../../../../../ui/format'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { useWords } from '../words'
import { live } from '../world'
import OpenOrders from './OpenOrders.vue'
import Suppliers from './Suppliers.vue'
import ToApprove from './ToApprove.vue'
import ToOrder from './ToOrder.vue'

const { t, locale } = useI18n()
const route = useRoute()
const words = useWords()
const buying = useLive(live.buying)
/** Figures that could not be read again are not said: the lists under them may have gone on. */
const figures = computed(() => (buying.error.value === undefined ? buying.data.value : undefined))

const views = { order: ToOrder, approve: ToApprove, open: OpenOrders, suppliers: Suppliers } as const
type Tab = keyof typeof views
const tabs = Object.keys(views) as Tab[]
const tab = computed<Tab>(() => tabs.find((key) => key === route.query['tab']) ?? 'order')
const counts = computed((): Partial<Record<Tab, number>> => {
  const now = figures.value
  return now === undefined ? {} : { order: now.toOrder.items, approve: now.toApprove.orders, open: now.open.orders, suppliers: now.suppliers.all }
})
const items = computed(() => tabs.map((key) => {
  const count = counts.value[key]
  return { value: key, label: t(`erp.buy.tab.${key}`), to: { path: '/purchasing', query: key === 'order' ? {} : { tab: key } }, ...(count === undefined ? {} : { count }) }
}))

const line = computed((): string | undefined => {
  const now = figures.value
  if (now === undefined) return undefined
  const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.buy.line.${key}`, facts, count)
  if (tab.value === 'order') return now.toOrder.items === 0 ? say('nothingLow') : [say('order', {}, now.toOrder.items), now.toOrder.today > 0 ? say('orderToday', {}, now.toOrder.today) : say('orderBy', { day: now.toOrder.first ?? '' })].join(' ')
  if (tab.value === 'approve') return now.toApprove.orders === 0 ? t('erp.buy.nothingWaitsText') : [say('approve', { total: now.toApprove.total }, now.toApprove.orders), now.toApprove.first === null ? '' : say('approveFirst', { day: now.toApprove.first })].join(' ')
  if (tab.value === 'open') return [say('open', { total: now.open.total }, now.open.orders), now.open.overdue === 0 ? '' : say('overdue', {}, now.open.overdue)].join(' ')
  return say('suppliers', { name: now.suppliers.worst.name, percent: formatPercent(now.suppliers.worst.onTime / 100, locale.value) })
})
</script>

<template>
  <!-- The same left edge on every tab: the panes of the approvals need the whole screen, so the lists have it, too. -->
  <Page :width="tab === 'approve' ? 'fill' : 'full'" data-page="purchasing">
    <PageHeader :title="t('erp.nav.purchasing')">
      <template v-if="line || !buying.error.value" #subtitle>{{ line }}<Skeleton v-if="!line" width="min(100%, 26rem)" /></template>
      <template #tabs><Tabs :items="items" :model-value="tab" :label="t('erp.nav.purchasing')" /></template>
    </PageHeader>
    <component :is="views[tab]" :key="tab" v-bind="tab === 'open' || tab === 'suppliers' ? { total: counts[tab] } : {}" />
  </Page>
</template>
