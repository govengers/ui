<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../Card/Card.vue'
import DateField from '../DateField/DateField.vue'
import { formatDay, plus, startOf, today, type Day } from '../dates'
import type { ListOption } from '../listbox'
import Meter from '../Meter/Meter.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import ValuePicker from './ValuePicker.vue'

// The work orders of a firm that looks after lifts.
interface Order { id: string; title: string; status: string; person: string | null; priority: string; labels: string[] }
const statuses: ListOption[] = [
  { value: 'open', label: 'Open', icon: 'circle' },
  { value: 'running', label: 'In progress', icon: 'circle-dot', tone: 'info' },
  { value: 'parts', label: 'Waiting for parts', icon: 'clock', tone: 'warning' },
  { value: 'check', label: 'To be inspected', icon: 'clipboard-list' },
  { value: 'done', label: 'Done', icon: 'circle-check', tone: 'success' },
]
const priorities: ListOption[] = [
  { value: 'high', label: 'High', icon: 'signal-high', hint: 'within 4 hours' }, { value: 'normal', label: 'Normal', icon: 'signal-medium', hint: 'this week' }, { value: 'low', label: 'Low', icon: 'signal-low', hint: 'with the next visit' },
]
const labels = ref<ListOption[]>(['Car door', 'Contract', 'Drive', 'Emergency call', 'Hydraulics', 'Inspection', 'Shaft lighting', 'Warranty'].map((label) => ({ value: label, label })))
const addLabel = (text: string): ListOption => {
  const made = { value: text, label: text }
  labels.value.push(made)
  return made
}

// One collection: the card shows the order that was used last in the table, and its keys change that one.
const orders = ref<Order[]>([
  { id: 'WO-2318', title: 'Car door of lift 3 closes in two goes', status: 'running', person: 'cem', priority: 'high', labels: ['Car door', 'Warranty'] },
  { id: 'WO-2321', title: 'Yearly inspection, Kornmarkt 8', status: 'check', person: 'eli', priority: 'low', labels: ['Inspection', 'Contract'] },
  { id: 'WO-2324', title: 'Light in the shaft flickers above the fourth floor', status: 'open', person: null, priority: 'normal', labels: ['Inspection'] },
  { id: 'WO-2309', title: 'Oil at the cylinder, Hafenstraße 41', status: 'parts', person: 'fio', priority: 'high', labels: ['Inspection', 'Hydraulics', 'Drive'] },
])
// Who has room: the open orders of each, those of other days and these.
const crewOf = [
  { value: 'ada', label: 'Adaeze Obi', others: 3 }, { value: 'bo', label: 'Bo Li', others: 1 }, { value: 'cem', label: 'Cem Aydın', others: 5 },
  { value: 'dor', label: 'Dorothea Lindqvist-Haas', off: 'off until 11 January' }, { value: 'eli', label: 'Eliška Dvořáková', others: 3 }, { value: 'fio', label: 'Fionn Gallagher', others: 1 },
]
const people = computed<ListOption[]>(() => crewOf.map(({ value, label, others = 0, off }) => {
  const count = others + orders.value.filter(({ person, status }) => person === value && status !== 'done').length
  return { value, label, avatar: true, hint: off ?? `${count} ${count === 1 ? 'order' : 'orders'}`, disabled: off !== undefined }
}))
const current = ref('WO-2318')
const order = computed(() => orders.value.find(({ id }) => id === current.value)!)
function follow(event: FocusEvent) {
  current.value = (event.target as Element).closest<HTMLElement>('[data-key]')?.dataset['key'] ?? current.value
}
const columns: TableColumn[] = [{ key: 'id', label: 'Order' }, { key: 'title', label: 'What', phone: 'title' }, { key: 'person', label: 'Person' }, { key: 'status', label: 'Status' }, { key: 'labels', label: 'Labels' }]

// The other three at once: what all of them have, what some have, and a change goes to each.
const three = computed(() => orders.value.slice(1))
const common = computed({
  get: () => labels.value.map(({ value }) => String(value)).filter((label) => three.value.every((one) => one.labels.includes(label))),
  set: (now) => {
    const taken = common.value.filter((label) => !now.includes(label))
    three.value.forEach((one) => (one.labels = [...new Set([...one.labels, ...now])].filter((label) => !taken.includes(label))))
  },
})
const some = computed(() => labels.value.map(({ value }) => String(value)).filter((label) => !common.value.includes(label) && three.value.some((one) => one.labels.includes(label))))

// What a choice would do, before it is made: the hours the crew has in each week without WO-2309.
const weeks = [{ value: 2, label: 'Week 2', hours: 56 }, { value: 3, label: 'Week 3', hours: 64 }, { value: 4, label: 'Week 4', hours: 12 }]
const week = ref(2)
const own = 5
const room = 67
const hoursOf = (value: string | number) => weeks.find((each) => each.value === value)!.hours

const { locale } = useI18n()
const tomorrow = plus(today(), { days: 1 })
const [friday, nextFriday] = [4, 11].map((days) => plus(startOf(today(), 'week'), { days })) as [Day, Day]
const days = computed<ListOption[]>(() => ([[tomorrow, 'Tomorrow'], [friday, 'Friday'], [nextFriday, 'End of next week']] as const)
  .filter(([day], at) => at !== 1 || day > tomorrow)
  .map(([value, label]) => ({ value, label, hint: formatDay(value, locale.value, { weekday: 'short', day: 'numeric', month: 'short' }) })))
const due = ref<Day | null>(nextFriday)
const dueText = computed(() => due.value && formatDay(due.value, locale.value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))

const held = ref('on-hold')
const narrow = ref('dor')
const crew = ref(['ada', 'bo', 'cem', 'fio'])

const picker = ref<{ open: () => void } | null>(null)
onMounted(() => { if (matchMedia('(min-width: 48.01rem)').matches) picker.value?.open() })
</script>

<template>
  <section class="first">
    <h2>A work order, changed where it stands</h2>
    <Card :title="order.title">
      <dl :key="order.id" class="facts">
        <div><dt>Status</dt><dd><ValuePicker ref="picker" v-model="order.status" label="Status" :options="statuses" shortcut="s" data-action="setStatus" /></dd></div>
        <div><dt>Person</dt><dd><ValuePicker v-model="order.person" label="Person" :options="people" none="Nobody yet" shortcut="a" data-action="assign" /></dd></div>
        <div><dt>Priority</dt><dd><ValuePicker v-model="order.priority" label="Priority" :options="priorities" shortcut="p" data-action="setPriority" /></dd></div>
        <div><dt>Labels</dt><dd><ValuePicker v-model="order.labels" label="Labels" :options="labels" :create="addLabel" placeholder="Add labels" shortcut="l" data-action="setLabels" /></dd></div>
      </dl>
    </Card>
  </section>
  <section @focusin="follow">
    <h2>The orders of the day</h2>
    <Table :columns="columns" :rows="orders" row-key="id" caption="Work orders">
      <template #cell-status="{ row }"><ValuePicker v-model="row.status" :label="`Status of ${row.id}`" :options="statuses" /></template>
      <template #cell-person="{ row }"><ValuePicker v-model="row.person" :label="`Person for ${row.id}`" :options="people" none="Nobody yet" /></template>
      <template #cell-labels="{ row }"><ValuePicker v-model="row.labels" :label="`Labels of ${row.id}`" :options="labels" :create="addLabel" placeholder="None" /></template>
    </Table>
  </section>
  <section>
    <h2>The labels of the last three at once</h2>
    <div class="bar">
      <span>3 orders</span>
      <ValuePicker v-model="common" :partly="some" label="Labels" aria-label="Labels of 3 orders" :options="labels" outline>
        <template #value>Labels</template>
      </ValuePicker>
    </div>
    <p class="quiet">On all: {{ common.join(', ') || 'none' }}. On some: {{ some.join(', ') || 'none' }}.</p>
  </section>
  <section>
    <h2>Which week has room for the oil at the cylinder</h2>
    <div class="line">
      <span>WO-2309, 5 h, planned for</span>
      <ValuePicker v-model="week" label="Week" :options="weeks" outline>
        <template #option="{ option, chosen }">
          <span class="week"><span>{{ option.label }}</span><span class="quiet">{{ hoursOf(option.value) + own }} of {{ room }} h</span><Meter class="load" show="bar" size="sm" :label="option.label" :value="hoursOf(option.value) + (chosen ? own : 0)" :limit="room" :preview="chosen ? undefined : hoursOf(option.value) + own" :reach="1.1" unit="h" /></span>
        </template>
      </ValuePicker>
    </div>
  </section>
  <section>
    <h2>When it is due: a day that is near, or any other</h2>
    <div class="line">
      <span>WO-2309, due</span>
      <ValuePicker v-model="due" label="Due" :options="days" :selected="due ? { value: due, label: dueText! } : null" none="No date" outline>
        <template v-if="due" #value>{{ dueText }}</template>
        <template #footer><DateField v-model="due" aria-label="Another day" size="sm" /></template>
      </ValuePicker>
    </div>
  </section>
  <section>
    <h2>An order that is closed, and one in a narrow column</h2>
    <div class="pair">
      <dl class="facts narrow">
        <div><dt>Status</dt><dd><ValuePicker model-value="done" label="Status" :options="statuses" readonly /></dd></div>
        <div><dt>Person</dt><dd><ValuePicker model-value="ada" label="Person" :options="people" readonly /></dd></div>
        <div><dt>Labels</dt><dd><ValuePicker :model-value="['Hydraulics']" label="Labels" :options="labels" disabled /></dd></div>
      </dl>
      <dl class="facts narrow">
        <div><dt>Status</dt><dd><ValuePicker v-model="held" label="Status" :options="statuses" /></dd></div>
        <div><dt>Person</dt><dd><ValuePicker v-model="narrow" label="Person" :options="people" /></dd></div>
        <div><dt>Crew</dt><dd><ValuePicker v-model="crew" label="Crew" :options="people" /></dd></div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.first { max-width: 26rem; min-height: 25rem; }
.facts { display: grid; gap: var(--ui-space-1); margin: 0; font-size: var(--ui-text-sm); }
.facts > div { display: grid; grid-template-columns: 6rem minmax(0, 1fr); align-items: center; }
.facts dt { color: var(--ui-muted); }
.facts dd { display: flex; min-width: 0; margin: 0; }
.narrow { flex: 0 1 15rem; }
.pair { display: flex; flex-wrap: wrap; gap: var(--ui-space-4) var(--ui-space-8); }
.bar, .line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); font-size: var(--ui-text-sm); }
.week { display: flex; flex: 1; flex-wrap: wrap; justify-content: space-between; gap: var(--ui-space-1) var(--ui-space-3); padding-block: var(--ui-space-1); }
.load { flex: 0 0 100%; }
.quiet { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.bar + .quiet { margin-block-start: var(--ui-space-2); }
@media (max-width: 48rem) { .first { min-height: 0; } }
</style>
