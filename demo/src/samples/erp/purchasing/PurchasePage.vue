<script setup lang="ts">
// The page of a purchase order: where every PO- number leads. It says how it stands and offers what
// can be done with it now, in the view where that is done.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type Fact } from '../../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import RecordHistory from '../RecordHistory.vue'
import { useWords } from '../words'
import { live } from '../world'
import Photos from './Photos.vue'
import PurchaseFacts from './PurchaseFacts.vue'
import { usePurchase } from './usePurchase'

const props = defineProps<{ id: string }>()
const { t } = useI18n()
const words = useWords()
const steps = usePurchase()
const read = useLive(live.purchase, () => ({ id: props.id }))
const purchase = computed(() => (read.data.value?.order.id === props.id ? read.data.value : undefined))
const missing = computed(() => read.error.value !== undefined && 'code' in read.error.value && read.error.value.code === 'not_found')

const tones = { approval: 'warning', ordered: undefined, arrived: 'info', received: 'success', returned: 'danger' } as const
const back = computed(() => (purchase.value?.order.status === 'approval' ? '/purchasing?tab=approve' : '/purchasing?tab=open'))
const actions = computed(() => (purchase.value === undefined ? [] : steps.value(purchase.value.order).map((step, index) => ({ ...step, primary: index === 0 }))))
/** When it comes or came, in the words that fit how it stands. */
const arrival = computed((): Fact => {
  const order = purchase.value?.order
  const day = (date: string): string => words.value.day(date)
  if (order?.status === 'received' && order.arrivedAt) return { label: t('erp.buy.came'), value: `${day(order.arrivedAt)}, ${words.value.time(order.arrivedAt)}` }
  if (order?.status === 'arrived') return { label: t('erp.buy.came'), value: t('erp.receive.dockSince', { dock: order.dock ?? '', time: words.value.time(order.arrivedAt ?? '') }) }
  if (order === undefined || order.due === null) return { label: t('erp.buy.due'), value: undefined }
  return { label: t('erp.buy.due'), value: order.overdue > 0 ? `${day(order.due)}, ${t('erp.receive.daysOverdue', { n: order.overdue }, order.overdue)}` : day(order.due) }
})
const facts = computed((): Fact[] => {
  const order = purchase.value?.order
  return [
    { label: t('erp.buy.total'), value: order && words.value.money(order.total) }, arrival.value,
    { label: t('erp.buy.orderedBy'), value: order?.by }, { label: t('erp.receive.contact'), value: purchase.value && `${purchase.value.contact}, ${purchase.value.city}` },
  ]
})
</script>

<template>
  <Page data-page="purchasing.detail">
    <PageHeader :title="missing ? id : purchase ? `${id}, ${purchase.order.supplierName}` : id" :back="back" :back-label="t('erp.nav.purchasing')" :actions="actions" :facts="missing ? [] : facts" :loading="!purchase && !missing && !read.error.value">
      <template v-if="purchase" #status><Badge :variant="tones[purchase.order.status]" :plain="!tones[purchase.order.status] || undefined">{{ t(`erp.purchase.${purchase.order.status}`) }}</Badge></template>
    </PageHeader>
    <EmptyState v-if="missing" kind="not-found" :title="t('erp.buy.gone', { order: id })" :description="t('erp.shortages.goneText')"><template #action><Button to="/purchasing?tab=open">{{ t('erp.buy.tab.open') }}</Button></template></EmptyState>
    <EmptyState v-else-if="read.error.value && !purchase" kind="failed" :title="t('erp.buy.failed')" :description="t('erp.shortages.failedText')"><template #action><Button @click="read.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <div v-else class="columns">
      <Card><PurchaseFacts v-if="purchase" :purchase="purchase" /><Skeleton v-else :lines="8" /></Card>
      <div class="side">
        <Photos :order="id" />
        <Card :title="t('erp.history.title')"><RecordHistory :id="id" /></Card>
      </div>
    </div>
  </Page>
</template>

<style scoped>
.columns { display: grid; }
.columns > * { min-width: 0; }
.columns, .side { gap: var(--ui-space-6); }
/* A Card gives a table its own edges. */
.columns { --lines-bleed: 0px; }
.side { display: grid; align-content: start; }
@media (min-width: 64rem) { .columns { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; } }
</style>
