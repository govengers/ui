<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import DateField from '../DateField/DateField.vue'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import RadioGroup from '../RadioGroup/RadioGroup.vue'
import { formatCurrency, formatDate, formatNumber } from '../format'
import { useSubmit } from '../submit'
import Popover from './Popover.vue'

const { locale } = useI18n()
const wait = (time: number) => new Promise((done) => setTimeout(done, time))

// The deliveries of a week, each moved from where its day stands. One is open from the start, so the page shows it.
interface Delivery { number: string; customer: string; date: string; window: string }
const deliveries = ref<Delivery[]>([
  { number: '2612-0148', customer: 'Lindqvist Boats', date: '2027-01-14', window: 'morning' },
  { number: '2612-0151', customer: 'Harbour Books', date: '2027-01-14', window: 'afternoon' },
  { number: '2612-0153', customer: 'Café Lindgrün', date: '2027-01-15', window: 'morning' },
  { number: '2612-0156', customer: 'Kletterhalle Überhang', date: '2027-01-15', window: 'afternoon' },
  { number: '2612-0160', customer: 'Tidewater Tools', date: '2027-01-18', window: 'morning' },
  { number: '2612-0163', customer: 'Studio Marlow', date: '2027-01-18', window: 'morning' },
  { number: '2612-0167', customer: 'Osteria Quattro Mani', date: '2027-01-19', window: 'afternoon' },
])
const windows = [{ value: 'morning', label: '08:00 to 12:00' }, { value: 'afternoon', label: '12:00 to 17:00' }]
const whenOf = ({ date, window }: Delivery) => `${formatDate(date, locale.value)}, ${windows.find(({ value }) => value === window)!.label}`
const moving = ref<string | undefined>(deliveries.value[0]!.number)
const said = ref('')
/** What is typed into the form of a row: there again after a press beside the panel, gone after Cancel. */
const wanted = ref(Object.fromEntries(deliveries.value.map((delivery) => [delivery.number, { ...delivery }])))
function cancel(delivery: Delivery): void {
  wanted.value[delivery.number] = { ...delivery }
  moving.value = undefined
}
async function move(number: string): Promise<void> {
  const sent = { ...wanted.value[number]! }
  const planned = deliveries.value.find((each) => each.number === number)!
  if (whenOf(sent) === whenOf(planned)) throw Object.assign(new Error('planned already'), { fields: { date: 'That is when it is planned. Choose another day or time.' } })
  await wait(700)
  deliveries.value = deliveries.value.map((each) => (each.number === number ? sent : each))
  wanted.value[number] = { ...sent }
  said.value = `${sent.customer} now gets it on ${whenOf(sent)}`
  if (moving.value === number) moving.value = undefined
}
/** Each row sends for itself: the next one can be moved while the first is on its way. */
const sending = Object.fromEntries(deliveries.value.map(({ number }) => [number, reactive(useSubmit(() => move(number)))]))

const order = 18430
const costs: [string, number][] = [['Material', 12877.4], ['Freight', 940], ['Packing', 300]]
const margin = costs.reduce((rest, [, amount]) => rest - amount, order)
const euro = (amount: number): string => formatCurrency(amount, locale.value, 'EUR')

// A filter that works while it is open.
const carriers = [
  { name: 'Alpenfracht', open: 14 }, { name: 'Bosporus Lines', open: 3 }, { name: 'Dahl & Sønn', open: 9 },
  { name: 'Elbe Kurier', open: 21 }, { name: 'Ferrovia Merci', open: 6 }, { name: 'Havel Transport', open: 2 },
  { name: 'Iberia Carga', open: 11 }, { name: 'Kestrel Freight', open: 5 }, { name: 'Moldau Spedition', open: 8 },
  { name: 'Nordlicht Logistik', open: 17 }, { name: 'Oder Express', open: 1 }, { name: 'Rhône Transports', open: 4 },
]
const chosen = ref<string[]>(['Elbe Kurier'])
const openOf = (open: number) => (open === 1 ? '1 open delivery' : `${open} open deliveries`)
const shown = computed(() => carriers.filter(({ name }) => chosen.value.length === 0 || chosen.value.includes(name)).reduce((sum, { open }) => sum + open, 0))
</script>

<template>
  <section>
    <h2>Moving a delivery</h2>
    <ul class="deliveries">
      <li v-for="delivery in deliveries" :key="delivery.number">
        <span class="what"><strong>{{ delivery.customer }}</strong><span class="quiet">{{ whenOf(delivery) }}</span></span>
        <Popover :model-value="moving === delivery.number" :title="`Delivery to ${delivery.customer}`" align="end" @update:model-value="(open) => { if (open) { sending[delivery.number]!.clear(); moving = delivery.number } else if (moving === delivery.number) moving = undefined }">
          <template #trigger="{ toggle, expanded }"><Button size="sm" v-bind="expanded" :aria-label="`Move the delivery to ${delivery.customer}`" @click="toggle">Move</Button></template>
          <form :id="`move-${delivery.number}`" v-bind="sending[delivery.number]!.form" class="form">
            <p class="quiet">Planned for {{ whenOf(delivery) }}. Elbe Kurier confirms a new day by email.</p>
            <Field label="Day" :error="sending[delivery.number]!.errors['date']" required><DateField v-model="wanted[delivery.number]!.date" name="date" min="2027-01-04" :readonly="sending[delivery.number]!.busy" /></Field>
            <Field label="Between" group><RadioGroup v-model="wanted[delivery.number]!.window" name="window" :options="windows" :disabled="sending[delivery.number]!.busy" /></Field>
            <p v-if="sending[delivery.number]!.error" role="alert">{{ sending[delivery.number]!.error }}</p>
          </form>
          <template #actions>
            <Button variant="ghost" :disabled="sending[delivery.number]!.busy" @click="cancel(delivery)">Cancel</Button>
            <Button type="submit" :form="`move-${delivery.number}`" variant="primary" data-action="moveDelivery" :loading="sending[delivery.number]!.busy">Move delivery</Button>
          </template>
        </Popover>
      </li>
    </ul>
    <p class="quiet" role="status">{{ said }}</p>
  </section>
  <section>
    <h2>Filtering by carrier</h2>
    <div class="row">
      <Popover label="Carrier" title="Carrier" class="long">
        <template #trigger="{ toggle, expanded }">
          <Button v-bind="expanded" @click="toggle"><template #icon><Icon name="funnel" /></template>{{ chosen.length === 1 ? chosen[0] : 'Carrier' }} <Badge v-if="chosen.length > 1" size="sm">{{ chosen.length }}</Badge></Button>
        </template>
        <div class="choices">
          <Checkbox v-for="{ name, open } in carriers" :key="name" v-model="chosen" name="carrier" :value="name" :label="name" :description="openOf(open)" />
        </div>
        <template #actions>
          <Button variant="ghost" :disabled="chosen.length === 0" @click="chosen = []">Show all</Button>
        </template>
      </Popover>
      <span class="quiet" role="status">{{ openOf(shown) }}</span>
    </div>
  </section>
  <section>
    <h2>How a margin is made up</h2>
    <p class="row">
      <span>Margin <strong>{{ formatNumber(margin / order * 100, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }} %</strong></span>
      <Popover title="Margin of the order" align="center">
        <template #trigger="{ toggle, expanded }"><Button variant="ghost" size="sm" label="Where the margin comes from" v-bind="expanded" @click="toggle"><template #icon><Icon name="circle-question-mark" /></template></Button></template>
        <dl class="sum">
          <div><dt>Order, net</dt><dd>{{ euro(order) }}</dd></div>
          <div v-for="[what, amount] in costs" :key="what"><dt>{{ what }}</dt><dd>{{ euro(-amount) }}</dd></div>
          <div class="rest"><dt>Margin</dt><dd>{{ euro(margin) }}</dd></div>
        </dl>
        <p class="quiet">Working hours are not in it yet.</p>
      </Popover>
    </p>
  </section>
  <section>
    <h2>Notes of a delivery</h2>
    <div class="row apart">
      <Popover label="Delivery note" placement="end">
        <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle"><template #icon><Icon name="message-square" /></template>Delivery note</Button></template>
        <p class="note">Signed by Ines Duarte at 09:20, two boxes short.</p>
      </Popover>
      <Popover label="Note for the driver" align="end">
        <template #trigger="{ toggle, expanded }"><Button v-bind="expanded" @click="toggle"><template #icon><Icon name="message-square" /></template>Note for the driver</Button></template>
        <p class="note">Ring at gate 3, the bell at the front does not work.</p>
      </Popover>
    </div>
  </section>
</template>

<style scoped>
.deliveries { max-width: 36rem; margin: 0; padding: 0; list-style: none; }
.deliveries li { display: flex; align-items: center; gap: var(--ui-space-3); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
/* The row a panel belongs to, also where it covers half of it. */
.deliveries li:has([aria-expanded="true"]) { background: var(--ui-surface-2); box-shadow: var(--ui-space-2) 0 var(--ui-surface-2), calc(-1 * var(--ui-space-2)) 0 var(--ui-surface-2); }
.what { flex: 1; min-width: 0; display: grid; }
.what strong { font-weight: var(--ui-weight-medium); }
.form { display: grid; gap: var(--ui-space-4); }
/* What is in sight ends in the middle of a carrier and fades: there is more. */
.long { --ui-popover-h: 20rem; }
.choices { min-width: 12rem; }
.sum { display: grid; gap: var(--ui-space-1); min-width: 15rem; margin: var(--ui-space-1) 0 0; font-size: var(--ui-text-sm); }
.sum div { display: flex; justify-content: space-between; gap: var(--ui-space-4); }
.sum dd { margin: 0; font-variant-numeric: tabular-nums; }
.sum .rest { padding-block-start: var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-raised-line); font-weight: var(--ui-weight-semibold); }
.sum + .quiet { margin: var(--ui-space-2) 0 0; }
.note { max-width: 16rem; padding: var(--ui-space-3) var(--ui-space-4); }
.quiet { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-3); align-items: center; }
.apart { justify-content: space-between; }
</style>
