<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Sheet from './Sheet.vue'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import DateField from '../DateField/DateField.vue'
import { useConfirm } from '../Dialog/confirm'
import Field from '../Field/Field.vue'
import Icon from '../Icon/Icon.vue'
import Input from '../Input/Input.vue'
import MoneyInput from '../MoneyInput/MoneyInput.vue'
import Select from '../Select/Select.vue'
import Textarea from '../Textarea/Textarea.vue'
import { formatCurrency, formatDate, formatDateTime } from '../format'
import { useSubmit } from '../submit'

const { locale } = useI18n()
const day = (date: string) => formatDate(date, locale.value)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// The repairs of a bicycle workshop.
interface Repair { id: string; bike: string; owner: string; work: string; mechanic: string; ready: string | null; price: number | null; waits: boolean }
const repairs = ref<Repair[]>([
  { id: 'R-1182', bike: 'Cargo bike, long', owner: 'Leyla Sandkamp', work: 'Motor makes a noise under load. Rear brake pads are down.', mechanic: 'Tomasz', ready: '2027-01-08', price: 268.4, waits: true },
  { id: 'R-1185', bike: 'City bike, blue', owner: 'Bo Li', work: 'New rear light, wheel trued.', mechanic: 'Ines', ready: '2027-01-05', price: 41.9, waits: false },
  { id: 'R-1190', bike: 'Racing bike', owner: 'Aleksandra Wiśniewska-Kowalczyk', work: 'Bottom bracket creaks. Chain and cassette replaced together.', mechanic: 'Tomasz', ready: '2027-01-12', price: 187, waits: false },
  { id: 'R-1191', bike: 'Child\'s bike, 20"', owner: 'Matteo Brisk', work: 'Both tubes, saddle raised.', mechanic: 'Ines', ready: '2027-01-05', price: 33.5, waits: false },
])
const mechanics = ['Ines', 'Tomasz'].map((name) => ({ value: name, label: name }))

/** Another one, for the picture of a sheet at the top: nothing it does touches the list. */
const single = ref<Repair>({ id: 'R-1178', bike: 'Tandem', owner: 'Henrike Aldag', work: 'Rear wheel rebuilt. Both chains are worn.', mechanic: 'Ines', ready: '2027-01-08', price: 212, waits: false })

/** The form for one of them: what is typed, and the call that keeps it. */
function useOrder(first: Repair, saved = (): void => undefined) {
  const draft = reactive<Repair>({ ...first })
  /** The outcome in words: the tick in the button is gone in a moment, and the list shows only part of an order. */
  const said = ref('')
  const job = useSubmit(async () => {
    said.value = ''
    await wait(700)
    const kept = [single.value, ...repairs.value].find(({ id }) => id === draft.id)
    if (!kept) throw Object.assign(new Error('Somebody closed this order in the meantime.'), { status: 410 })
    Object.assign(kept, draft)
    said.value = `Repair ${draft.id} is saved, ready on ${day(draft.ready!)}.`
    saved()
  })
  function take(repair: Repair) {
    Object.assign(draft, repair)
    said.value = ''
    job.clear()
  }
  return { draft, job, said, take }
}
const shown = useOrder(single.value)
const open = ref(false)
const { draft, job: order, said, take } = useOrder(repairs.value[0]!, () => { open.value = false })
function edit(repair: Repair) {
  take(repair)
  open.value = true
}
const confirm = useConfirm()
async function giveBack() {
  const { id, owner } = draft
  if (await confirm({
    title: `Give ${id} back unrepaired?`,
    text: `${owner} pays €25.00 for the estimate. The order is closed for good.`,
    action: 'Give back',
    cancel: 'Keep the order',
    danger: true,
    call: 'closeRepair',
    run: () => wait(600),
  })) {
    open.value = false
    repairs.value = repairs.value.filter((repair) => repair.id !== id)
    said.value = `${id} goes back to ${owner}, unrepaired.`
  }
}

// Ines was faster: her version first, then one's own change once more.
const { draft: mine, job: late, said: agreed, take: takeLate } = useOrder(repairs.value[1]!)
const clash = ref(true)
function takeHers() {
  takeLate({ ...mine, ready: '2027-01-07' })
  clash.value = false
}
function again() {
  takeLate({ ...mine, ready: '2027-01-05' })
  clash.value = true
}

const filtering = ref(false)
const who = ref<string[]>([])
const onlyWaiting = ref(false)
const found = computed(() => repairs.value.filter(({ mechanic, waits }) => (who.value.length === 0 || who.value.includes(mechanic)) && (!onlyWaiting.value || waits)))
/** Why the list is empty, by what was ticked and nothing else. */
const nobody = computed(() => `No repair ${who.value.length === 1 ? `of ${who.value[0]} ` : ''}${onlyWaiting.value ? 'waits for a part' : 'is open'}.`)
function unfilter() {
  who.value = []
  onlyWaiting.value = false
}

const history = ref(false)
const steps = computed(() => [
  ['2026-12-14T16:20:00', 'Brought in by Leyla Sandkamp. Key 7 is with it.'],
  ['2026-12-15T09:05:00', 'Tomasz: noise comes from the bearing of the motor, not from the chain.'],
  ['2026-12-15T09:40:00', 'Estimate of €268.40 sent.'],
  ['2026-12-15T18:12:00', 'Leyla Sandkamp agreed by mail and asks for new brake pads, too.'],
  ['2026-12-16T08:15:00', 'Bearing 6903-2RS ordered with Radgroßhandel Hansen, 2 pieces.'],
  ['2026-12-18T11:30:00', `Hansen: the bearing comes on ${day('2027-01-05')}, the holidays are in between.`],
  ['2026-12-18T11:45:00', 'Leyla Sandkamp told by phone. She takes a loan bike, no.\u00a03.'],
  ['2026-12-21T10:10:00', 'Brake pads front and rear replaced, discs measured: 1.6\u00a0mm, good until spring.'],
  ['2026-12-21T10:55:00', 'Tires pumped to 3.5 bar, a cut in the rear one marked.'],
  ['2026-12-22T14:00:00', 'Moved to the cellar, place 12, until the bearing is there.'],
  ['2026-12-28T09:30:00', `Hansen confirms ${day('2027-01-05')}. Ready on ${day('2027-01-08')}, as agreed.`],
].reverse())

const parts = ref(false)
const choosing = ref(false)
const stock = computed(() => [['Bearing 6903-2RS', 0, `comes on ${day('2027-01-05')}`], ['Brake pads, resin', 14, 'shelf C 4'], ['Tube 20", car valve', 6, 'shelf A 1'], ['Chain, 11 speed', 3, 'shelf C 2'], ['Rear light, hub dynamo', 9, 'shelf B 3']] as const)
const sizes = { sm: 'filters', md: 'a form', lg: 'a record', xl: 'a document' } as const
const size = ref<keyof typeof sizes>()
</script>

<template>
  <section>
    <h2>A repair order beside its list</h2>
    <Sheet inline :title="`Repair ${single.id}`" :description="`${single.bike} of ${single.owner}, here since ${day('2026-12-14')}`" :form="shown.job.form" :busy="shown.job.busy.value" :error="shown.job.error.value">
      <div class="fields">
        <Field label="What is to be done" :error="shown.job.errors['work']" required><Textarea v-model="shown.draft.work" name="work" :rows="2" /></Field>
        <div class="two">
          <Field label="Mechanic"><Select v-model="shown.draft.mechanic" name="mechanic" :options="mechanics" /></Field>
          <Field label="Ready on" :error="shown.job.errors['ready']" required><DateField v-model="shown.draft.ready" name="ready" min="2026-12-28" /></Field>
        </div>
      </div>
      <template #actions>
        <Button :disabled="shown.job.busy.value" @click="shown.take(single)">Cancel</Button>
        <Button type="submit" variant="primary" :loading="shown.job.busy.value" :done="shown.job.done.value">Save repair</Button>
      </template>
    </Sheet>
    <p class="muted said" role="status">{{ shown.said.value }}</p>
  </section>

  <section>
    <h2>Changing an order from the list</h2>
    <ul class="list">
      <li v-for="repair in repairs" :key="repair.id" class="row">
        <button type="button" class="open" @click="edit(repair)"><strong>{{ repair.bike }}</strong><span class="muted">{{ repair.owner }}, <span class="id">{{ repair.id }}</span></span></button>
        <span class="muted day">{{ repair.waits ? 'waits for a part' : `ready ${day(repair.ready!)}` }}</span>
        <span class="price">{{ formatCurrency(repair.price ?? 0, locale, 'EUR') }}</span>
        <Icon name="chevron-right" size="sm" class="muted" />
      </li>
    </ul>
    <p class="muted said" role="status">{{ said }}</p>
    <Sheet v-model="open" :title="`Repair ${draft.id}`" :description="`${draft.bike}, ${draft.owner}`" :form="order.form" :busy="order.busy.value" :error="order.error.value">
      <div class="fields">
        <Field label="What is to be done" :error="order.errors['work']" required><Textarea v-model="draft.work" name="work" :rows="3" /></Field>
        <Field label="Mechanic"><Select v-model="draft.mechanic" name="mechanic" :options="mechanics" /></Field>
        <Field label="Ready on" :error="order.errors['ready']" required><DateField v-model="draft.ready" name="ready" min="2026-12-28" /></Field>
        <Field label="Agreed price" hint="The owner is asked again above this" :error="order.errors['price']" required><MoneyInput :model-value="draft.price === null ? null : Math.round(draft.price * 100)" name="price" :min="0" @update:model-value="draft.price = $event === null ? null : $event / 100" /></Field>
        <div class="bar"><Button @click="choosing = true"><template #icon><Icon name="package" /></template>Look for a part</Button></div>
        <div><Button variant="ghost" class="back" @click="giveBack"><template #icon><Icon name="undo-2" /></template>Give back unrepaired</Button></div>
      </div>
      <template #actions="{ close }">
        <Button :disabled="order.busy.value" @click="close">Cancel</Button>
        <Button type="submit" variant="primary" data-action="updateRepair" :loading="order.busy.value">Save repair</Button>
      </template>
    </Sheet>
    <Sheet v-model="choosing" title="Parts in stock" :description="`For ${draft.id}`">
      <ul class="parts"><li v-for="[part, pieces, where] in stock" :key="part"><span>{{ part }}<span class="muted">{{ where }}</span></span><span>{{ pieces }}</span></li></ul>
    </Sheet>
  </section>

  <section>
    <h2>Filters from the left, the button says what comes out</h2>
    <div class="bar">
      <Button @click="filtering = true"><template #icon><Icon name="funnel" /></template>Filter</Button>
      <span class="muted" role="status">{{ found.length }} of {{ repairs.length }} repairs</span>
    </div>
    <ul v-if="found.length > 0" class="found">
      <li v-for="{ id, bike, mechanic, waits } in found" :key="id"><span>{{ bike }}</span><span class="muted">{{ mechanic }}{{ waits ? ', waits for a part' : '' }}</span></li>
    </ul>
    <p v-else class="found">{{ nobody }} <Button size="sm" @click="unfilter">Clear filters</Button></p>
    <Sheet v-model="filtering" title="Filter" side="left" size="sm">
      <div class="fields">
        <Field label="Mechanic" group><Checkbox v-for="{ value, label } in mechanics" :key="value" v-model="who" name="mechanic" :value="value" :label="label" /></Field>
        <Field label="State" group><Checkbox v-model="onlyWaiting" name="waits" label="Waits for a part" /></Field>
      </div>
      <template #actions>
        <Button variant="ghost" @click="unfilter">Clear</Button>
        <Button variant="primary" @click="filtering = false">{{ found.length === 1 ? 'Show 1 repair' : `Show ${found.length} repairs` }}</Button>
      </template>
    </Sheet>
  </section>

  <section>
    <h2>Something long to read</h2>
    <Button @click="history = true"><template #icon><Icon name="rotate-ccw-clock" /></template>History of R-1182</Button>
    <Sheet v-model="history" title="History of R-1182" description="Cargo bike, Leyla Sandkamp">
      <ol class="steps"><li v-for="[at, text] in steps" :key="at"><time class="muted" :datetime="at">{{ formatDateTime(at!, locale) }}</time>{{ text }}</li></ol>
    </Sheet>
  </section>

  <section>
    <h2>From the bottom, the list above stays in view</h2>
    <Button @click="parts = true"><template #icon><Icon name="package" /></template>Parts in stock</Button>
    <Sheet v-model="parts" title="Parts in stock" side="bottom" size="lg">
      <table>
        <thead><tr><th scope="col">Part</th><th scope="col" class="number">Pieces</th><th scope="col">Where</th></tr></thead>
        <tbody><tr v-for="[part, pieces, where] in stock" :key="part"><td>{{ part }}</td><td class="number">{{ pieces }}</td><td class="muted">{{ where }}</td></tr></tbody>
      </table>
    </Sheet>
  </section>

  <section>
    <h2>Refused, and on its way</h2>
    <div class="pair">
      <Sheet inline size="sm" title="Repair R-1185" :form="late.form" :busy="late.busy.value" :error="clash ? `Ines set it to ${day('2027-01-07')} a minute ago. Take her version, then add yours.` : late.error.value">
        <Field label="Ready on"><DateField v-model="mine.ready" name="ready" /></Field>
        <template #actions>
          <Button :disabled="late.busy.value" @click="again">Cancel</Button>
          <Button v-if="clash" variant="primary" @click="takeHers">Take her version</Button>
          <Button v-else type="submit" variant="primary" :loading="late.busy.value" :done="late.done.value">Save repair</Button>
        </template>
      </Sheet>
      <!-- The picture of a moment: nothing in it can be pressed. -->
      <Sheet inline size="sm" busy title="Repair R-1191" inert>
        <Field label="Ready on"><DateField model-value="2027-01-05" name="ready" disabled /></Field>
        <template #actions><Button disabled>Cancel</Button><Button variant="primary" loading>Save repair</Button></template>
      </Sheet>
    </div>
    <p class="muted said" role="status">{{ agreed }}</p>
  </section>

  <section>
    <h2>Four widths</h2>
    <div class="bar"><Button v-for="(what, name) in sizes" :key="name" @click="size = name">{{ name }}, {{ what }}</Button></div>
    <Sheet :model-value="size !== undefined" :size="size" :title="`Size ${size}`" description="On a phone all four come from the bottom, as wide as the screen." @update:model-value="size = undefined">
      <Field label="Bike"><Input model-value="City bike, blue" name="bike" /></Field>
    </Sheet>
  </section>
</template>

<style scoped>
.fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: var(--ui-space-4); }
/* Its icon stands on the edge of the fields. */
.back { margin-inline-start: calc(-0.4 * var(--ui-control-h) - var(--ui-border-width)); }
.found { max-width: 32rem; margin: var(--ui-space-3) 0 0; padding: 0; list-style: none; }
.found li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--ui-space-4); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.list { max-width: 44rem; margin: 0; padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
.row { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto 5.5rem auto; align-items: center; gap: var(--ui-space-4); padding: var(--ui-space-2); }
.row + .row { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.open { display: grid; align-content: center; min-width: 0; min-height: var(--ui-touch-min); padding: 0; border: 0; background: none; text-align: start; overflow-wrap: anywhere; }
.open::after { content: ""; position: absolute; inset: 0; }
.open:focus-visible { outline: none; }
.row:has(.open:focus-visible) { outline: 2px solid var(--ui-focus); outline-offset: -2px; }
@media (hover: hover) {
  .row:hover { background: var(--ui-surface-2); }
}
.id { white-space: nowrap; }
.open strong { font-weight: var(--ui-weight-medium); }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.said { margin: 0; }
.said:not(:empty) { margin-block-start: var(--ui-space-3); }
.price { text-align: end; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.steps { display: grid; gap: var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
.steps li { display: grid; text-wrap: pretty; }
.parts { margin: 0; padding: 0; list-style: none; }
.parts li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-2); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
.parts li > :first-child { display: grid; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: var(--ui-space-2) var(--ui-space-3) var(--ui-space-2) 0; text-align: start; border-block-end: var(--ui-border-width) solid var(--ui-divider); }
th { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
.number { width: 5rem; padding-inline-end: var(--ui-space-6); text-align: end; }
.pair { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-6); }
@media (max-width: 40rem) {
  .row { grid-template-columns: minmax(0, 1fr) auto; }
  .day, .row > :last-child { display: none; }
}
</style>
