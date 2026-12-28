<script setup lang="ts">
// The dock: which trucks are here, which come today, which should have been here, and beside them the
// one that is open, to be counted and booked in. Made for a phone in a glove; on a wide screen the list
// stays beside it. The address says which one is open.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import type { PaneName } from '../../../../../ui/Panes/panes'
import Panes from '../../../../../ui/Panes/Panes.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { recordRoute } from '../records'
import { live } from '../world'
import type { Stage } from '../world/incoming'
import { countOf, useCounts } from './counts'
import DeliveryList from './DeliveryList.vue'
import DeliveryView from './DeliveryView.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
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

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const narrow = computed(() => panes.value?.room === 'narrow')
/** The one in the address. Without one it is the last one looked at, at first the truck that has stood longest. */
const asked = computed(() => String(route.params['id'] ?? '') || undefined)
const last = ref<string>()
watch(asked, (id) => { last.value = id ?? last.value }, { immediate: true })
watch(all, (rows) => { last.value ??= rows[0]?.id }, { immediate: true })
const current = computed(() => asked.value ?? (all.value.some((each) => each.id === last.value) ? last.value : all.value[0]?.id))
const delivery = computed(() => all.value.find((each) => each.id === current.value))

/** A number that is not on its way may still be an order: with its own page. */
const order = computed(() => (current.value?.startsWith('PO-') ? recordRoute(current.value, (name) => router.hasRoute(name)) : undefined))

const list = '/receiving'
function go(id: string): void {
  if (id !== asked.value) void router[narrow.value ? 'push' : 'replace'](`${list}/${id}`)
}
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

/** On a phone the address says which pane is seen, so the way back of the browser closes the open one. */
const beside = ref<PaneName>('list')
const pane = computed<PaneName>({
  get: () => (narrow.value ? (asked.value === undefined ? 'list' : 'main') : beside.value),
  set(name) {
    beside.value = name
    if (!narrow.value) return
    if (name === 'main') { if (current.value !== undefined) go(current.value) }
    else if (String(history.state?.back ?? '').split('?')[0] === list) router.back()
    else void router.replace(list)
  },
})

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
    <PageHeader :title="t('erp.receive.title')">
      <template v-if="!failed" #subtitle><template v-if="!loading">{{ line }}</template><Skeleton v-else width="min(100%, 22rem)" /></template>
    </PageHeader>
    <EmptyState v-if="failed" kind="failed" :title="t('erp.receive.failed')" :description="t('erp.receive.failedText')">
      <template #action><Button @click="again">{{ t('ui.retry') }}</Button></template>
    </EmptyState>
    <EmptyState v-else-if="!loading && all.length === 0" kind="all-clear" icon="truck" :title="t('erp.receive.emptyTitle')" :description="t('erp.receive.emptyText')" />
    <Panes
      v-else ref="panes" v-model="pane" covers="opened" remember="erp.receiving"
      :list="{ label: t('erp.receive.list'), size: 23, min: 18, max: 32 }" :main="{ label: delivery?.supplierName ?? t('erp.receive.delivery'), of: current ?? '', min: 24 }"
    >
      <template #list><DeliveryList ref="trucks" :deliveries="all" :current="current" :loading="loading" :follow="!narrow" @choose="go" @found="openAt" /></template>
      <template #main>
        <div v-if="loading" class="coming"><Skeleton width="50%" /><Skeleton width="70%" /><Skeleton v-for="field in 3" :key="field" shape="rect" height="3.5rem" /></div>
        <DeliveryView v-else-if="delivery" ref="view" :key="delivery.id" :delivery="delivery" :all="all" :bins="bins.items.value" :find="find" @go="go" />
        <EmptyState v-else kind="not-found" :title="t('erp.receive.gone', { order: current })" :description="t('erp.receive.goneText')">
          <template #action><Button :to="list">{{ t('erp.receive.back') }}</Button><Button v-if="order" variant="ghost" :to="order">{{ t('erp.receive.openOrder', { order: current }) }}</Button></template>
        </EmptyState>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.coming { display: grid; align-content: start; gap: var(--ui-space-4); padding-block-start: var(--ui-space-4); }
</style>
