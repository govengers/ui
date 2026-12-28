<script setup lang="ts">
import { computed, ref } from 'vue'
import BarList from '../BarList/BarList.vue'
import Button from '../Button/Button.vue'
import EmptyState from '../EmptyState/EmptyState.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import SegmentedControl from './SegmentedControl.vue'
import { useSubmit } from '../submit'

const periods = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }] as const
type Period = (typeof periods)[number]['value']
const period = ref<Period>('month')
const shipped = {
  week: { Rotterdam: 41, Gothenburg: 26, Harwich: 9, Basel: 17 },
  month: { Rotterdam: 172, Gothenburg: 118, Harwich: 87, Basel: 54 },
  year: { Rotterdam: 1986, Gothenburg: 1204, Harwich: 911, Basel: 738 },
}
const ports = computed(() => Object.entries(shipped[period.value]).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value))
const pallets = computed(() => ports.value.reduce((sum, port) => sum + port.value, 0))

const layouts = [{ value: 'list', label: 'List', icon: 'list' }, { value: 'tiles', label: 'Tiles', icon: 'layout-grid' }] as const
const layout = ref<(typeof layouts)[number]['value']>('list')
const wording = ref('')
const orders = [
  { id: '7731', customer: 'Nordkant Beschläge', place: 'Harwich', pallets: 2 },
  { id: '7734', customer: 'Aleksandra Wiśniewska-Kowalczyk Textil', place: 'Gothenburg', pallets: 14 },
  { id: '7736', customer: 'Bo Li', place: 'Basel', pallets: 1 },
  { id: '7740', customer: 'Meridian Glas', place: 'Rotterdam', pallets: 9 },
]
const found = computed(() => orders.filter(order => `${order.id} ${order.customer} ${order.place}`.toLowerCase().includes(wording.value.trim().toLowerCase())))

const views = [{ value: 'list', label: 'List', icon: 'list' }, { value: 'tiles', label: 'Tiles', icon: 'layout-grid' }, { value: 'plan', label: 'Timeline', icon: 'chart-no-axes-gantt' }, { value: 'calendar', label: 'Calendar', icon: 'calendar' }] as const
const opens = ref<(typeof views)[number]['value']>('list')

const messages = [
  { from: 'Gate 2', text: 'The lorry for Basel is here an hour early.', unread: true },
  { from: 'Ines Halvorsen', text: 'Dock 4 is free again.', unread: true },
  { from: 'Customs', text: 'Shipment 7731 may leave.', unread: false },
  { from: 'Bo Li', text: 'One pallet is enough.', unread: false },
]
const inbox = [{ value: 'all', label: 'All', count: 4 }, { value: 'unread', label: 'Unread', count: 2 }, { value: 'mine', label: 'For me', count: 0 }] as const
const box = ref<(typeof inbox)[number]['value']>('unread')
const shown = computed(() => (box.value === 'mine' ? [] : messages.filter(({ unread }) => unread || box.value === 'all')))

const urgency = ref<'low' | 'normal' | 'high'>()
const reported = ref('')
const { form, errors, busy } = useSubmit(async () => {
  const when = urgency.value === 'high' ? 'today' : urgency.value === 'normal' ? 'this week' : 'with the next round'
  await new Promise(answer => setTimeout(answer, 600))
  reported.value = `The fault is reported. Somebody comes ${when}.`
})

const some = ref<Period>('week')
</script>

<template>
  <section>
    <h2>Pallets shipped, by period</h2>
    <div class="figure">
      <div class="head">
        <p role="status"><span class="total ui-display">{{ pallets.toLocaleString('en') }}</span> pallets this {{ period }}</p>
        <SegmentedControl v-model="period" label="Period" name="period" :options="periods" />
      </div>
      <BarList :items="ports" label="Pallets by port" />
    </div>
  </section>
  <section>
    <h2>The view of a list, in a toolbar</h2>
    <div class="figure">
      <div class="toolbar">
        <Input v-model="wording" type="search" name="search" placeholder="Order, customer, port" aria-label="Search orders" class="search" />
        <SegmentedControl v-model="layout" label="View" name="view" :options="layouts" icon-only />
      </div>
      <ul v-if="found.length > 0" class="orders" :data-view="layout">
        <li v-for="order in found" :key="order.id"><span class="quiet">{{ order.id }}</span><span>{{ order.customer }}</span><span class="quiet">{{ order.place }}</span></li>
      </ul>
      <EmptyState v-else :query="wording.trim()"><template #action><Button @click="wording = ''">Clear the search</Button></template></EmptyState>
    </div>
  </section>
  <section>
    <h2>A setting with icons and words</h2>
    <Field label="Orders open as" group><SegmentedControl v-model="opens" name="opens" :options="views" /></Field>
  </section>
  <section>
    <h2>The same in a narrow column</h2>
    <Field label="Orders open as" group class="narrow"><SegmentedControl v-model="opens" :options="views" /></Field>
  </section>
  <section>
    <h2>Messages with their counts</h2>
    <SegmentedControl v-model="box" label="Messages" name="messages" size="sm" :options="inbox" />
    <ul class="messages">
      <li v-for="message in shown" :key="message.text" :data-unread="message.unread || undefined"><span>{{ message.from }}</span><span class="quiet">{{ message.text }}</span></li>
      <li v-if="shown.length === 0" class="quiet">No message for you.</li>
    </ul>
  </section>
  <section>
    <h2>How urgent it is, in a form</h2>
    <p v-if="reported" role="status">{{ reported }}</p>
    <form v-else v-bind="form" class="form">
      <Field label="When does the gate have to work again?" group required :error="errors['urgency']">
        <SegmentedControl v-model="urgency" name="urgency" block :disabled="busy" :options="[{ value: 'low', label: 'Can wait' }, { value: 'normal', label: 'This week' }, { value: 'high', label: 'Today' }]" />
      </Field>
      <Button type="submit" variant="primary" data-action="reportFault" :loading="busy">Report the fault</Button>
    </form>
  </section>
  <section>
    <h2>One period without data, and all locked</h2>
    <div class="toolbar">
      <SegmentedControl v-model="some" label="Period" :options="[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year', disabled: true }]" />
      <SegmentedControl model-value="week" label="Period" disabled :options="periods" />
    </div>
  </section>
</template>

<style scoped>
.figure { max-width: 34rem; }
.head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--ui-space-3); margin-bottom: var(--ui-space-4); color: var(--ui-muted); }
/* The figure and its words stay in one line: the control goes under them first. */
.head > p { flex: 1 1 auto; }
.total { font-size: var(--ui-text-2xl); color: var(--ui-ink); line-height: var(--ui-leading-tight); }
.toolbar { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); align-items: center; }
.toolbar + * { margin-block-start: var(--ui-space-3); }
.search { flex: 1 1 12rem; }
.quiet { color: var(--ui-muted); }
.orders, .messages { margin-block: var(--ui-space-3) 0; margin-inline: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.orders[data-view="list"] > li { display: grid; grid-template-columns: 3rem minmax(0, 1fr) auto; gap: var(--ui-space-2); padding-block: var(--ui-space-2); border-bottom: var(--ui-border-width) solid var(--ui-divider); }
.orders[data-view="tiles"] { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-3); }
.orders[data-view="tiles"] > li { display: grid; align-content: start; padding: var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); }
.messages { max-width: 34rem; }
.messages > li { display: grid; grid-template-columns: 8rem minmax(0, 1fr); gap: var(--ui-space-2); padding-block: var(--ui-space-2); }
.messages > li.quiet { grid-template-columns: none; }
.messages > li[data-unread] > :first-child { font-weight: var(--ui-weight-semibold); }
.form { display: grid; justify-items: start; gap: var(--ui-space-3); max-width: 26rem; }
.form > :first-child { width: 100%; }
.narrow { max-width: 17rem; }
</style>
