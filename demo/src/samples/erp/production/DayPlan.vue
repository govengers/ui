<script setup lang="ts">
// One day of the hall for a narrow screen: the days as a strip, and under it what each work centre has
// to do then and what leaves the house. The dot at a day says that there is too much work on it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../../../../ui/Card/Card.vue'
import { formatDay } from '../../../../../ui/dates'
import { formatNumber } from '../../../../../ui/format'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ItemGroup, ListItem } from '../../../../../ui/ItemList/items'
import Menu from '../../../../../ui/Menu/Menu.vue'
import Meter from '../../../../../ui/Meter/Meter.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import TabPanel from '../../../../../ui/Tabs/TabPanel.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import { useTab } from '../../../../../ui/Tabs/tabs'
import { sum } from '../rules/plan'
import { centres } from '../data/catalogue'
import type { Op } from '../data/model'
import { recordRoute } from '../records'
import type { ProductionRow, Step } from '../world/rows'
import RecordText from '../RecordText.vue'
import { formOf, useWords } from '../words'
import { hoursOn, onDay, type Hall } from './useHall'
import type { Making } from './useMaking'

const props = defineProps<{ hall: Hall; making: Making }>()
const { t, locale } = useI18n()
const words = useWords()

/** What stands in a row: an order at a work centre, or a customer order that leaves. */
interface Row extends ListItem { late: boolean; order?: ProductionRow; op?: Op }

const board = computed(() => props.hall.board.value)
const days = computed(() => (board.value?.days ?? []).map(onDay).filter((each) => each <= props.hall.until.value))
const day = useTab('day', days)
const tabs = computed(() => days.value.map((each, index) => ({
  value: each, label: index === 0 ? t('ui.today') : formatDay(each, locale.value, { weekday: 'short', day: 'numeric' }),
  ...(board.value?.overloads.some((over) => onDay(over.day) === each) ? { mark: t('erp.production.day.tooMuch') } : board.value?.crowded.some((over) => onDay(over.day) === each) ? { mark: t('erp.production.day.tooMuchLater') } : {}),
})))

function rowOf(order: ProductionRow, step: Step): Row {
  const wait = step.state === 'done' ? undefined : props.hall.waits.value(step)
  const of = t('erp.production.at.of', { made: step.made, quantity: order.quantity })
  const made = step.state === 'done' ? t('erp.making.finished') : step.state === 'running' ? of : step.state === 'paused' ? `${t('erp.making.paused')}, ${of}` : undefined
  return {
    id: `${order.id}:${step.op}`, title: `${order.id}, ${order.quantity} ${order.name}`, end: t('erp.production.hours', { n: formatNumber(hoursOn(step), locale.value) }), text: wait ?? made ?? props.hall.held.value(step) ?? props.hall.whom.value(order),
    late: wait !== undefined && order.daysLate > 0, order, op: step.op,
    // The step it stands at is the plain address: reported there, the page goes on with the next one.
    to: { name: 'production.detail', params: { id: order.id }, query: step.op === order.op ? {} : { step: step.op } },
  }
}
const groups = computed((): ItemGroup<Row>[] => (props.hall.loading.value ? [] : [
  ...centres.map(({ op }) => ({
    id: op, label: t(`erp.op.${op}`), count: false as const, empty: t('erp.production.day.none'),
    items: props.hall.orders.value.flatMap((order) => order.steps.filter((step) => step.op === op && onDay(step.planned) === day.value).map((step) => rowOf(order, step))),
  })),
  {
    id: 'dispatch', label: t('erp.production.day.leaving'), count: false, empty: t('erp.production.day.nothing'),
    items: (board.value?.promises ?? []).filter((each) => onDay(each.day) === day.value).map((each): Row => ({
      id: each.id, title: t('erp.production.leaves', { order: each.id, customer: each.customer }), text: each.ready ? t('erp.sales.ready') : props.hall.ships.value({ ships: each.ships, daysLate: each.late }), late: each.late > 0, to: recordRoute(each.id),
    })),
  },
]))
const hoursOf = (op: string): number => sum(groups.value.find((group) => group.id === op)?.items ?? [], ({ order }) => { const step = order?.steps.find((each) => each.op === op); return step === undefined ? 0 : hoursOn(step) })
/** What comes to this day once its parts are here, where that is too much: the hours beside each work centre are those of the plan. */
const later = computed(() => (board.value?.crowded ?? []).filter((each) => onDay(each.day) === day.value).map(({ op, day: on, over, orders, hours, capacity }) => [
  words.value.say('erp.production.crowded', { op, day: on, over }, formOf(over)), words.value.say('erp.production.joins', { orders: words.value.list(orders), hours, capacity }, orders.length),
].join(' ')))
const capacityOf = (op: string): number | undefined => centres.find((centre) => centre.op === op)?.hours
</script>

<template>
  <div class="plan">
    <Skeleton v-if="tabs.length === 0" shape="rect" height="var(--ui-control-h)" />
    <Tabs v-else id="plan-day" v-model="day" :label="t('erp.production.day.strip')" :items="tabs" />
    <TabPanel tabs="plan-day" :value="day ?? ''">
      <p v-for="text in later" :key="text" class="later"><RecordText :text="text" /></p>
      <Card flush><ItemList :label="t('erp.production.title')" :groups="groups" :of="day" :follow="false" :level="2" :loading="hall.loading.value">
        <template #groupEnd="{ group }"><Meter v-if="capacityOf(group.id)" class="hours" size="sm" show="numbers" :label="group.label" :value="hoursOf(group.id)" :limit="capacityOf(group.id)!" unit="h" /></template>
        <template #text="{ item }"><span :data-late="item.late || undefined">{{ item.text }}</span></template>
        <template #action="{ item }">
          <Menu v-if="!hall.locked.value && item.order && making.menu.value(item.order, item.op).length > 0" :label="t('ui.actionsFor', { row: item.title })" :items="making.menu.value(item.order, item.op, board?.release.includes(item.order.id))" />
        </template>
      </ItemList></Card>
    </TabPanel>
  </div>
</template>

<style scoped>
/* In a look without boxes the line of the tabs is the one over the list. */
.plan { --ui-card-rule: transparent; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); min-width: 0; }
/* On the narrowest phone the name of the work centre keeps its room. */
.hours { inline-size: min(11rem, 100vw - 13rem); }
[data-late] { color: var(--ui-danger); }
.later { margin: 0 0 var(--ui-space-4); color: var(--ui-warning-ink); }
</style>
