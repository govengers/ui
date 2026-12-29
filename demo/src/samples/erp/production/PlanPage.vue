<script setup lang="ts">
// The production plan: has every work centre a doable day, and what moves when one has not? The board
// for a wide screen, one day at a time for a narrow one, and the same orders as a list. At the foot
// stands the one thing the plan asks for next.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import { formatNumber } from '../../../../../ui/format'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import type { TableKey } from '../../../../../ui/Table/Table.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import { walkOf, type Walk } from '../../../../../ui/blocks/DetailDrawer/walk'
import { formOf, useWords } from '../words'
import { live } from '../world'
import DayPlan from './DayPlan.vue'
import HallBoard from './HallBoard.vue'
import MoveDialog from './MoveDialog.vue'
import NextStep from './NextStep.vue'
import OrderList from './OrderList.vue'
import OrderLook from './OrderLook.vue'
import { useHall } from './useHall'
import { useMaking } from './useMaking'
import { useRoom } from './useRoom'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const hall = useHall()
const making = useMaking()

type View = 'board' | 'list'
const view = computed<View>({
  get: () => (route.query['view'] === 'list' ? 'list' : 'board'),
  // Another way to see the same orders: what was filtered in the list does not belong to the board.
  set: (to) => void router.replace({ query: to === 'list' ? { view: 'list' } : {} }),
})
const views = computed(() => [{ value: 'board', label: t('erp.production.board'), icon: 'chart-no-axes-gantt' as const }, { value: 'list', label: t('erp.production.list'), icon: 'list' as const }])
const place = ref<HTMLElement | null>(null)
/** Room for the board: names, and four days beside them. */
const wide = useRoom(place, 40)

const open = ref<TableKey | null>(null)
const opened = computed({ get: () => (open.value === null ? null : String(open.value)), set: (id) => { open.value = id } })
const board = computed(() => hall.board.value)
const empty = computed(() => board.value !== undefined && board.value.orders === 0 && hall.orders.value.length === 0)

/** Through the orders of the board as through the rows of the list: closed, one goes on at the one that was open last. */
const hallBoard = useTemplateRef<{ focus: () => void }>('hallBoard')
const orderList = useTemplateRef<{ walk: Walk | undefined }>('orderList')
const walk = computed((): Walk | undefined => (view.value === 'list' ? orderList.value?.walk : { ...walkOf(hall.orders.value.map(({ id }) => id), open.value, (id) => { open.value = id }), focus: () => hallBoard.value?.focus() }))

const line = computed(() => {
  if (board.value === undefined) return undefined
  const { orders, waiting, overloads, crowded: [crowded] } = board.value
  const n = (value: number): string => formatNumber(value, locale.value)
  const load = overloads.map(({ op, day, over }, index) => {
    const said = words.value.say(index === 0 ? 'erp.production.over' : 'erp.production.lower', { op, day, over: n(over) }, formOf(over))
    return index === 0 || locale.value === 'de' ? said : said.charAt(0).toLowerCase() + said.slice(1)
  })
  const later = overloads.length > 0 || crowded === undefined ? [] : [words.value.say('erp.production.crowded', { op: crowded.op, day: crowded.day, over: n(crowded.over) }, formOf(crowded.over))]
  return [waiting === 0 ? t('erp.production.noneWaiting') : t('erp.production.waiting', { n: waiting, total: orders }, waiting), load.length === 0 ? t('erp.production.fits') : `${words.value.list(load)}.`.replace('..', '.'), ...later].join(' ')
})
/** About as long as the sentence on its way: the lines it will take are held, and nothing moves when it comes. */
const expected = computed(() => [t('erp.production.waiting', { n: 2, total: 10 }, 2), `${words.value.list([0, 1].map((n) => words.value.say(n === 0 ? 'erp.production.over' : 'erp.production.lower', { op: 'assemble', day: '2027-01-15', over: '2.5' }, 2)))}.`].join(' '))
</script>

<template>
  <Page width="full" data-page="production.board" class="plan">
    <PageHeader :title="t('erp.production.title')" :subtitle="empty ? undefined : line" :loading="!line && !hall.failed.value && 'subtitle'" :expected="expected">
      <template #actions><SegmentedControl v-model="view" class="views" name="view" :label="t('erp.production.view')" :options="views" /></template>
    </PageHeader>
    <Banner v-if="view === 'board'" :open="hall.failed.value && board !== undefined" variant="danger">{{ t('erp.production.failed') }}<template #action><Button size="sm" @click="hall.retry">{{ t('ui.retry') }}</Button></template></Banner>

    <div ref="place" class="place">
      <EmptyState v-if="view === 'board' && hall.failed.value && !board" kind="failed" :title="t('erp.shortages.failedFirst')" :description="t('erp.shortages.failedText')"><template #action><Button @click="hall.retry">{{ t('ui.retry') }}</Button></template></EmptyState>
      <EmptyState v-else-if="empty && view === 'board'" kind="first-use" icon="factory" :title="t('erp.production.empty')" :description="t('erp.production.emptyText')"><template #action><Button :to="{ name: 'sales.list' }">{{ t('erp.search.sales') }}</Button></template></EmptyState>
      <DetailDrawer v-else-if="wide !== undefined" v-model="open" :walk="walk" :target="live['production.item']" :title="(order) => `${order.id}, ${order.quantity} ${order.name}`"
        :gone="t('erp.production.look.gone', { order: open })" :to="(id: TableKey) => ({ name: 'production.detail', params: { id } })" sync-query>
        <template #list>
          <OrderList v-if="view === 'list'" ref="orderList" v-model:open="open" :hall="hall" :making="making" />
          <HallBoard v-else-if="wide" ref="hallBoard" v-model:open="opened" :hall="hall" :making="making" />
          <DayPlan v-else :hall="hall" :making="making" />
        </template>
        <template #default="{ item }"><OrderLook :order="item" :hall="hall" :making="making" /></template>
        <template #actions="{ item }">
          <Button v-if="board?.release.includes(item.id)" variant="primary" data-action="releaseProduction" :disabled="hall.locked.value" @click="making.release([item.id])">{{ t('erp.production.release') }}</Button>
          <Button :to="{ name: 'production.detail', params: { id: item.id } }">{{ t('erp.production.open') }}</Button>
        </template>
      </DetailDrawer>
    </div>
    <!-- An order that is open beside the board has its own next step at its foot, in the same place. -->
    <NextStep v-if="board && !empty && open === null" :board="board" :making="making" :locked="hall.locked.value" />
    <MoveDialog v-model="making.asked.value" :move="making.move" />
  </Page>
</template>

<style scoped>
.place { min-width: 0; }
/* On a phone it has a row of its own: beside it the sentence would be four lines long. */
@media (max-width: 40rem) { .views { inline-size: 100%; min-inline-size: calc(100vi - var(--ui-space-8)); } }
</style>
