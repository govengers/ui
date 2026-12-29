<script setup lang="ts">
// The dock: which trucks are here, which come today, which should have been here, and beside them the
// one that is open, to be counted and booked in. Made for a phone in a glove; on a wide screen the list
// stays beside it. The address says which one is open.
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { recordRoute } from '../records'
import { useBeside } from '../useBeside'
import { live } from '../world'
import type { Stage } from '../world/incoming'
import { countOf, useCounts } from './counts'
import DeliveryList from './DeliveryList.vue'
import DeliveryView from './DeliveryView.vue'

const { t } = useI18n()
const route = useRoute()
const store = useCounts()
const read = useLive(live.deliveries)
const bins = useLiveList(live.bins, { limit: 200 })
const all = computed(() => read.data.value ?? [])
const loading = computed(() => read.data.value === undefined || bins.loading.value)
const failed = computed(() => loading.value && (read.error.value ?? bins.error.value) !== undefined)
const again = (): void => { read.retry(); bins.retry() }
/** How the dock stands: what is here, what else comes today, what should have come. */
const line = computed(() => {
  const of = (stage: Stage): number => all.value.filter((each) => each.stage === stage).length
  return [t('erp.receive.line.gate', of('gate')), ...(['today', 'overdue'] as const).filter((stage) => of(stage) > 0).map((stage) => t(`erp.receive.line.${stage}`, of(stage)))].join(' ')
})
/** About as long as the sentence on its way: the lines it will take are held, and nothing moves when it comes. */
const expected = computed(() => [t('erp.receive.line.gate', 1), t('erp.receive.line.today', 2), t('erp.receive.line.overdue', 1)].join(' '))

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const asked = computed(() => String(route.params['id'] ?? '') || undefined)
const { current, marked, narrow, pane, go } = useBeside({ asked: () => asked.value, ids: () => all.value.map((each) => each.id), to: (id) => `/receiving${id === undefined ? '' : `/${id}`}`, panes: () => panes.value })
const delivery = computed(() => all.value.find((each) => each.id === current.value))

/** A number that is not on its way may still be an order: with its own page. */
const order = computed(() => (current.value?.startsWith('PO-') ? recordRoute(current.value) : undefined))

/** A number that was scanned while another delivery is open. */
function find(number: string): boolean {
  const known = all.value.some((each) => each.id === number)
  if (known) go(number)
  return known
}
/** A label that was scanned at the gate says which item is in the hand, too. */
function openAt(id: string, item?: string): void {
  const found = all.value.find((each) => each.id === id)
  if (found !== undefined && item !== undefined) countOf(store, found).open = item
  go(id)
}

// A scanner types wherever the focus is, in capitals and digits: that goes into the field for it.
const trucks = useTemplateRef('trucks')
const view = useTemplateRef('view')
const toScan = (): void => { if ((narrow.value && asked.value === undefined) || !view.value?.focus()) trucks.value?.focus() }
function onKey(event: KeyboardEvent): void {
  const typing = (event.target as HTMLElement).closest('input, textarea, select, [role="dialog"], [role="combobox"], [contenteditable]')
  if (!typing && !event.ctrlKey && !event.metaKey && !event.altKey && /^[A-Z\d]$/.test(event.key)) toScan()
}
onMounted(() => {
  document.addEventListener('keydown', onKey, true)
  if (asked.value === undefined) trucks.value?.focus()
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey, true))
</script>

<template>
  <Page width="fill" data-page="receiving">
    <PageHeader :title="t('erp.receive.title')" :subtitle="loading ? undefined : line" :loading="loading && !failed && 'subtitle'" :expected="expected" />
    <EmptyState v-if="failed" kind="failed" :title="t('erp.receive.failed')" :description="t('erp.receive.failedText')">
      <template #action><Button @click="again">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="!loading && all.length === 0" kind="all-clear" icon="truck" :title="t('erp.receive.emptyTitle')" :description="t('erp.receive.emptyText')" />
    <Panes
      v-else ref="panes" v-model="pane" covers="opened" remember="erp.receiving"
      :list="{ label: t('erp.receive.list'), size: 23, min: 18, max: 32 }" :main="{ label: delivery?.supplierName ?? t('erp.receive.delivery'), of: current ?? '', min: 24 }"
    >
      <template #list><DeliveryList ref="trucks" :deliveries="all" :current="marked" :loading="loading" :follow="!narrow" @choose="go" @found="openAt" /></template>
      <template #main>
        <div v-if="loading" class="coming"><Skeleton width="50%" /><Skeleton width="70%" /><Skeleton v-for="field in 3" :key="field" shape="rect" height="3.5rem" /></div>
        <DeliveryView v-else-if="delivery" ref="view" :key="delivery.id" :delivery="delivery" :all="all" :bins="bins.items.value" :find="find" :covered="narrow && asked === undefined" @go="go" />
        <EmptyState v-else kind="not-found" :title="t('erp.receive.gone', { order: current })" :description="t('erp.receive.goneText')">
          <template #action><Button to="/receiving">{{ t('erp.receive.back') }}</Button><Button v-if="order" variant="ghost" :to="order">{{ t('erp.receive.openOrder', { order: current }) }}</Button></template>
        </EmptyState>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.coming { display: grid; align-content: start; gap: var(--ui-space-4); padding-block-start: var(--ui-space-4); }
</style>
