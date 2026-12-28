<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import { formatCurrency, formatNumber } from '../format'
import Meter from './Meter.vue'

const { locale } = useI18n()
const hours = (value: number) => formatNumber(value, locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR')

const planned = ref(96)
const waiting = ref([
  { id: 'MO-2216', what: '6 lift benches 1500 x 750', hours: 14.4 },
  { id: 'MO-2219', what: '4 packing tables 1800 x 800', hours: 9.6 },
  { id: 'MO-2221', what: '10 tool trolleys, three drawers', hours: 12.5 },
])
const ticked = ref(['MO-2216', 'MO-2221'])
const chosen = computed(() => waiting.value.filter(({ id }) => ticked.value.includes(id)))
const after = computed(() => planned.value + chosen.value.reduce((sum, order) => sum + order.hours, 0))
const tick = (id: string, on: boolean) => { ticked.value = on ? [...ticked.value, id] : ticked.value.filter(other => other !== id) }
function plan() {
  planned.value = after.value
  waiting.value = waiting.value.filter(({ id }) => !ticked.value.includes(id))
  ticked.value = []
}

/** Day 19 of 30: an even pace has used 19 thirtieths of the budget. */
const pace = 19 / 30
const centres = [
  { name: 'Travel', spent: 8412.75, budget: 8000 },
  { name: 'Software', spent: 6904.1, budget: 7500 },
  { name: 'Training', spent: 3180.4, budget: 5000 },
  { name: 'Repairs', spent: 0, budget: 2400 },
  { name: 'Company party', spent: 1260, budget: null },
]
const columns: TableColumn[] = [
  { key: 'name', label: 'Cost centre' },
  { key: 'spent', label: 'Spent', align: 'end', phone: 'figure' },
  { key: 'used', label: 'Used', width: '36%' },
  { key: 'budget', label: 'Budget', align: 'end' },
  { key: 'left', label: 'Left', align: 'end' },
  { key: 'ahead', label: 'Ahead of pace', align: 'end' },
]
/** Spent sooner than evenly: what somebody has to ask about while there is still something left. */
const ahead = (row: (typeof centres)[number]) => (row.budget === null ? 0 : Math.max(0, row.spent - row.budget * pace))

const stations = [['Saw and laser', 2.8, 4.8], ['Welding', 0, 8.8], ['Assembly', 26.4, 24], ['Packing', 11.5, 16]] as const
const days = [['Tue 12', 8.4], ['Wed 13', 12], ['Thu 14', 9.6], ['Fri 15', 14.4], ['Mon 18', 0], ['Tue 19', 26.8]] as const
</script>

<template>
  <section>
    <h2>Planning a week</h2>
    <div class="plan">
      <Meter label="Assembly, 18 to 22 January" :value="planned" :limit="120" :preview="after" remaining unit="h" :format="hours" />
      <ul v-if="waiting.length > 0">
        <li v-for="order in waiting" :key="order.id">
          <Checkbox :model-value="ticked.includes(order.id)" :name="order.id" @update:model-value="tick(order.id, $event === true)">{{ order.id }}, {{ order.what }}<span class="ui-visually-hidden">, {{ hours(order.hours) }} h</span></Checkbox>
          <span aria-hidden="true">{{ hours(order.hours) }} h</span>
        </li>
      </ul>
      <p v-else>Every order has its week.</p>
      <p class="ui-visually-hidden" role="status">{{ chosen.length === 0 ? '' : after > 120 ? `${hours(after - 120)} h over` : `${hours(120 - after)} h left` }}</p>
      <div><Button variant="primary" :disabled="chosen.length === 0" data-action="planOrders" @click="plan">Plan {{ chosen.length === 0 ? 'orders' : chosen.length === 1 ? '1 order' : `${chosen.length} orders` }}{{ after > 120 ? ' anyway' : '' }}</Button></div>
    </div>
  </section>
  <section>
    <h2>Budgets on day 19 of 30</h2>
    <p class="how">The tick below a bar is an even pace.</p>
    <Table :columns="columns" :rows="centres" row-key="name" caption="Cost centres, 19 November">
      <template #cell-spent="{ row }">{{ euro(row.spent) }}</template>
      <template #cell-used="{ row }"><Meter show="bar" :label="row.name" :value="row.spent" :limit="row.budget" :format="euro" :reach="1.1" :mark="row.budget ? { value: row.budget * pace, label: `even pace: ${euro(row.budget * pace)}` } : undefined" /></template>
      <template #cell-budget="{ row }">{{ row.budget === null ? '' : euro(row.budget) }}</template>
      <template #cell-left="{ row }"><span v-if="row.budget !== null" :class="{ over: row.spent > row.budget }">{{ euro(row.budget - row.spent) }}</span></template>
      <template #cell-ahead="{ row }">{{ ahead(row) > 0 ? euro(ahead(row)) : '' }}</template>
    </Table>
  </section>
  <section>
    <h2>Will it last?</h2>
    <div class="grid">
      <Meter label="Cycle 29, day 7 of 10" :value="38" :limit="70" unit="days" :mark="{ value: 49, label: 'Even pace today: 49' }" note="At this pace 54 of 70 days are done on Friday." />
      <Meter label="Drawings and scans" :value="231" :limit="250" unit="GB" :warn-at="0.9" note="Full in about five weeks." />
    </div>
  </section>
  <section>
    <h2>Which station has room today, and which day</h2>
    <dl>
      <div v-for="[station, value, limit] in stations" :key="station"><dt>{{ station }}</dt><dd><Meter show="numbers" :label="station" :value="value" :limit="limit" remaining unit="h" :format="hours" :reach="1.25" /></dd></div>
    </dl>
    <div class="days">
      <div v-for="[day, value] in days" :key="day"><strong>{{ day }}</strong><Meter show="numbers" size="sm" :label="`Assembly, ${day}`" :value="value" :limit="24" unit="h" :format="hours" /></div>
    </div>
  </section>
  <section>
    <h2>Full, over, less, not known</h2>
    <div class="grid">
      <Meter label="Exactly full" :value="40" :limit="40" unit="GB" />
      <Meter label="Over the limit" :value="46.5" :limit="40" unit="GB" />
      <Meter label="Far over" :value="96" :limit="40" :reach="1.25" unit="GB" />
      <Meter label="Less than before" :value="31" :limit="40" :preview="12" unit="GB" />
      <Meter label="Target passed" :value="312" :limit="280" target unit="meals" />
      <Meter label="No limit" :value="1.93" :limit="null" :format="euro" />
      <Meter label="Not known" :value="null" :limit="40" />
      <Meter label="Refused" :value="null" :limit="40" missing="Only the owner sees this" />
      <Meter label="Loading" :value="null" :limit="40" loading />
    </div>
  </section>
</template>

<style scoped>
.plan { display: grid; gap: var(--ui-space-4); max-width: 34rem; }
.plan ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.plan li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); }
.plan li span { font-size: var(--ui-text-sm); color: var(--ui-muted); white-space: nowrap; }
.how { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-sm); color: var(--ui-muted); }
.over { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); gap: var(--ui-space-6) var(--ui-space-8); }
dl { display: grid; gap: var(--ui-space-3); width: 100%; max-width: 40rem; margin: 0; font-size: var(--ui-text-sm); }
dl > div { display: grid; grid-template-columns: 7rem minmax(0, 1fr); gap: var(--ui-space-4); align-items: center; }
dd { margin: 0; }
.days { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: var(--ui-space-4); margin-block-start: var(--ui-space-6); }
.days strong { font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); color: var(--ui-ink); }
</style>
