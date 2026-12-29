<script setup lang="ts">
// What costs more than one may spend alone: one after the other, what has to be decided first on top.
// A yes or a no opens the next one, and Undo takes the last answer back.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive } from '@/api/vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Button from '../../../../../ui/Button/Button.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ListItem } from '../../../../../ui/ItemList/items'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import type { Decision } from '../../../../../ui/blocks/DecisionCard/decision'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useCommands } from '../commands'
import RecordLink from '../RecordLink.vue'
import { useBeside } from '../useBeside'
import { useWords } from '../words'
import { live } from '../world'
import type { PurchaseRow } from '../world/rows'
import Approval from './Approval.vue'
import LastDecisions from './LastDecisions.vue'
import NotWaiting from './NotWaiting.vue'

const { t } = useI18n()
const route = useRoute()
const words = useWords()
const read = useLive(live.approvals)
const all = computed(() => read.data.value ?? [])
const loading = computed(() => read.data.value === undefined)

const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const to = (id?: string) => ({ path: '/purchasing', query: { tab: 'approve', ...(id === undefined ? {} : { item: id }) } })
const { current, marked, narrow, pane, go } = useBeside({ asked: () => (typeof route.query['item'] === 'string' ? route.query['item'] : undefined), ids: () => all.value.map((each) => each.order.id), to, panes: () => panes.value })
const open = computed(() => all.value.find((each) => each.order.id === current.value))

const until = ({ decideBy, decideWhy }: PurchaseRow): string | undefined => (decideBy === null ? undefined : t(`erp.buy.until.${decideWhy ?? 'price'}`, { day: words.value.day(decideBy) }))
const items = computed(() => all.value.map(({ order, hangs }): ListItem => ({
  id: order.id, title: order.supplierName, end: words.value.money(order.total), text: [order.id, ...(hangs[0] === undefined ? [] : [t('erp.buy.for', { order: hangs[0].order })])].join(', '), note: until(order), tone: order.decideWhy === 'hall' ? 'warning' : undefined,
})))

const choose = (id: string | null | undefined): void => { if (id != null) go(id) }

const send = useCommands()
let answered: string | undefined
async function decide(id: string, { approved, reason }: Decision): Promise<void> {
  answered = id
  try {
    await send(approved ? 'approvePurchase' : 'returnPurchase', {
      id, ...(approved ? {} : { body: { reason: reason ?? '' } }),
      // Whoever has gone on to another order does not see the card that would say it.
      get onFailure() { return open.value?.order.id === id ? 'throw' : 'toast' },
    })
  } catch (failure) {
    answered = undefined
    throw failure
  }
}
/** The one that comes by itself after an answer comes in; one that somebody chose is there. */
const comes = ref(false)
watch(() => open.value?.order.id, (_, before) => {
  comes.value = before !== undefined && before === answered
  answered = undefined
})
const nothing = computed(() => !loading.value && all.value.length === 0)
const done = useTemplateRef<HTMLElement>('done')
// With the last one went the Button that was pressed: the news takes its place.
watch(nothing, (now) => { if (now && document.activeElement === document.body) done.value?.focus() }, { flush: 'post' })

const approval = useTemplateRef('approval')
const root = computed(() => (panes.value?.$el as HTMLElement | undefined) ?? null)
/** On a phone the order is behind the list: a letter never answers what nobody has read. */
const isRead = (): boolean => open.value !== undefined && (panes.value?.isSeen('main') ?? false)
useShortcuts(() => t('erp.buy.tab.approve'), () => [
  { keys: 'a', label: t('erp.buy.keys.approve'), when: isRead(), run: () => approval.value?.approve() },
  { keys: 'r', label: t('erp.buy.return'), when: isRead(), run: () => approval.value?.decline() },
], { scope: root })
</script>

<template>
  <EmptyState v-if="loading && read.error.value" kind="failed" :title="t('erp.buy.failed')" :description="t('erp.shortages.failedText')"><template #action><Button @click="read.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
  <div v-else-if="nothing" ref="done" class="nothing" tabindex="-1">
    <EmptyState kind="all-clear" :title="t('erp.buy.nothingWaits')" />
    <LastDecisions />
  </div>
 <template v-else>
  <Banner :open="read.error.value !== undefined" variant="danger">{{ t('erp.buy.old') }}<template #action><Button size="sm" @click="read.retry">{{ t('ui.retry') }}</Button></template></Banner>
  <Panes
    ref="panes" v-model="pane" covers="opened" remember="erp.approvals"
    :list="{ label: t('erp.buy.tab.approve'), size: 22, min: 18, max: 30 }" :main="{ label: open?.order.supplierName ?? t('erp.buy.order'), of: current ?? '', min: 26 }"
  >
    <template #list>
      <ItemList class="list" :label="t('erp.buy.tab.approve')" :items="items" :loading="loading" :loading-rows="3" :follow="!narrow" :model-value="marked ?? null" @update:model-value="(id) => !narrow || open === undefined ? choose(id) : undefined" @open="choose($event.id)" />
    </template>
    <template #main>
      <div v-if="loading" class="coming"><Skeleton width="60%" /><Skeleton width="35%" /><Skeleton shape="rect" height="8rem" /><Skeleton shape="rect" height="8rem" /></div>
      <template v-else-if="open">
        <PaneHead :title="open.order.supplierName"><template #subtitle><RecordLink :id="open.order.id" /></template></PaneHead>
        <Approval ref="approval" :key="open.order.id" :class="{ comes }" :purchase="open" :decide="(decision) => decide(open!.order.id, decision)" />
      </template>
      <NotWaiting v-else-if="current !== undefined" :id="current"><Button :to="to()">{{ t('erp.buy.others') }}</Button></NotWaiting>
    </template>
  </Panes>
 </template>
</template>

<style scoped>
.list { padding-block-start: var(--ui-space-2); }
.coming { display: grid; align-content: start; gap: var(--ui-space-4); }
.nothing { display: grid; align-content: start; gap: var(--ui-space-8); padding-block-start: var(--ui-space-4); }
.nothing:focus { outline: 0; }
.comes { animation: ui-arrive var(--ui-duration) var(--ui-ease-out) backwards; }
</style>
