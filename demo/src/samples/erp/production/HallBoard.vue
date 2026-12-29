<script setup lang="ts">
// The hall by days: a row for each work centre with the hours it has, and under them what leaves the
// house on the day it was promised. An order is moved with the hand; what it does to the days and to
// the customer is on the board before it is put down.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import { formatNumber } from '../../../../../ui/format'
import Lanes from '../../../../../ui/blocks/Lanes/Lanes.vue'
import type { LaneItem, LaneMove } from '../../../../../ui/blocks/Lanes/lanes'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { recordRoute } from '../records'
import DayLoad from './DayLoad.vue'
import { onDay, orderOf, type Hall } from './useHall'
import type { Making } from './useMaking'

const props = defineProps<{ hall: Hall; making: Making }>()
/** The order that is open beside the board. */
const open = defineModel<string | null>('open', { required: true })
const { t, locale } = useI18n()
const router = useRouter()

const lanes = useTemplateRef('lanes')
const board = computed(() => props.hall.board.value)
const orders = computed(() => new Map(props.hall.orders.value.map((order) => [order.id, order])))
/** So wide that number, quantity and item can be read on it, and eleven days stand on a small screen; zooming out shows the whole month. */
const zoom = ref(1.84)
/** The table is the list of this page: this is always the board. */
const view = ref<'lanes' | 'table' | undefined>('lanes')

/** The bar that was pressed; opened from a link it is the step that comes next. */
const pressed = ref<string>()
const selected = computed(() => {
  if (open.value === null) return undefined
  if (pressed.value !== undefined && orderOf(pressed.value) === open.value) return pressed.value
  const order = orders.value.get(open.value)
  return order && `${order.id}:${order.op ?? 'pack'}`
})
const marked = computed(() => (open.value === null ? undefined : props.hall.rows.value.flatMap(({ bars }) => bars.filter((bar) => bar.series === open.value).map((bar) => bar.id))))
watch(open, (now, before) => {
  // From the order beside it, J and K lead on: the board goes along, the focus stays where it is.
  if (now !== null && now !== before && pressed.value !== undefined && orderOf(pressed.value) !== now) pressed.value = undefined
})
/** The bar that was looked at last: closed, one goes on there and not where it began, from the order and from the bar that was pressed. */
let looked: string | undefined
watch(selected, (now, before) => {
  looked = now ?? before
  if (now === undefined && document.activeElement?.matches('[data-lane-item]')) focus()
}, { immediate: true, flush: 'sync' })
function focus(): void {
  if (looked !== undefined) lanes.value?.goTo(looked)
}

function onOpen({ id }: LaneItem): void {
  if (orders.value.has(orderOf(id))) {
    pressed.value = id
    open.value = orderOf(id)
    return
  }
  void router.push(recordRoute(orderOf(id)))
}
function actions({ id }: LaneItem): MenuItem[] {
  const order = orders.value.get(orderOf(id))
  if (order === undefined || props.hall.locked.value) return []
  // Moving by a day and to a date is in the menu already.
  const op = order.steps.find((step) => id.endsWith(step.op))?.op
  return props.making.menu.value(order, op, board.value?.release.includes(order.id)).filter((item) => item.action !== undefined)
}
const hoursText = (load: number, capacity?: number): string => (capacity === undefined ? t('erp.production.hours', { n: formatNumber(load, locale.value) }) : t('erp.production.hoursOf', { hours: formatNumber(load, locale.value), capacity: formatNumber(capacity, locale.value) }))

function move(moved: LaneMove): Promise<boolean> {
  const { id, op, day } = props.hall.target(moved)
  return props.making.move(id, op, day, 'throw')
}
const on = <Day extends { op: string; day: string }>(all: readonly Day[] | undefined, op: string, at: number): Day | undefined => all?.find((each) => each.op === op && onDay(each.day) === onDay(new Date(at).toISOString()))
defineExpose({ focus })
</script>

<template>
  <Lanes
    ref="lanes" v-model:zoom="zoom" v-model:view="view" :as-table="false" :rows="hall.rows.value" :label="t('erp.production.title')" :heading="t('erp.production.centre')" scale="days" week-numbers worked-only :working="{ days: [1, 2, 3, 4, 5] }" :resize="false" tall
    :from="hall.from.value" :to="hall.until.value" :selected="selected" :marked="marked" :load-text="hoursText" :loading="hall.loading.value" :move="hall.locked.value ? undefined : move" :refuse="hall.refuse" :actions="actions" @open="onOpen"
  >
    <template #note="{ item }">
      <template v-if="orders.get(orderOf(item.id))">
        <p class="note">{{ hall.whom.value(orders.get(orderOf(item.id))!) }}</p>
        <p class="note" :data-late="orders.get(orderOf(item.id))!.daysLate > 0 || undefined">{{ hall.ships.value(orders.get(orderOf(item.id))!) }}</p>
        <p v-if="board?.release.includes(orderOf(item.id))" class="note">{{ t('erp.production.notReleased') }}</p>
      </template>
    </template>
    <template #load="{ row, load, capacity, items, at, close }">
      <DayLoad :op="row.id" :hours="load" :capacity="capacity" :day="new Date(at).toISOString()" :overload="on(board?.overloads, row.id, at)" :crowded="on(board?.crowded, row.id, at)" :items="items.map((item) => ({ id: item.id, label: item.label, hours: item.load ?? 0 }))">
        <template #default="{ relief, label }"><Button variant="primary" size="sm" data-action="moveOperation" :disabled="hall.locked.value" @click="() => { close(); void making.move(relief.order, row.id as never, relief.day) }">{{ label }}</Button></template>
      </DayLoad>
    </template>
  </Lanes>
</template>

<style scoped>
.note { margin: 0; color: var(--ui-ink-2); }
.note[data-late] { color: var(--ui-danger); }
</style>
