<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Badge from '../Badge/Badge.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import { useSubmit } from '../submit'
import Disclosure from './Disclosure.vue'

const parts = [
  { key: 'delivery', label: 'Delivery', hint: 'Quay 4, Bremen', lines: ['Quay 4, 28217 Bremen, gate B', 'Monday to Friday, 7:00 to 15:30. The crane has to be booked a day before.'] },
  { key: 'payment', label: 'Payment', hint: '30 days net, by transfer', lines: ['Invoices go by mail to Tove Berg, one for each delivery.', 'A reminder goes out after 7 days, the second one after 14.'] },
  { key: 'papers', label: 'Papers with the goods', missing: '2 missing', lines: ['Here: delivery note, packing list, certificate of origin.', 'Missing: the safety sheet of the varnish and the papers of the crane.'] },
  { key: 'people', label: 'People to talk to', hint: 'Marit Lindqvist and 2 others', lines: ['Marit Lindqvist, orders', 'Jon Aune, goods in', 'Tove Berg, invoices'] },
]
const open = ref<Record<string, boolean>>({ payment: true })
const all = computed(() => parts.every(part => open.value[part.key]))
const turnAll = () => { open.value = Object.fromEntries(parts.map(part => [part.key, !all.value])) }

const to = ref('Lindqvist Boats, Bremen')
const reference = ref('PO-8812')
const partly = ref(true)
const quietly = ref(false)
const set = computed(() => [reference.value, partly.value && 'in parts', quietly.value && 'no mail'].filter(Boolean).join(', ') || 'nothing set')
const created = ref('')
// A server in the page: it knows the reference already, and says so at the field, or beside the button when the field holds another one by then.
const taken = 'PO-8812 is on shipment 2026-118 already.'
const { form, busy, done, error, errors } = useSubmit(async () => {
  const sent = { to: to.value, reference: reference.value }
  created.value = ''
  await new Promise(resolve => setTimeout(resolve, 600))
  if (sent.reference === 'PO-8812') throw Object.assign(new Error(taken), { status: 422, code: 'invalid', fields: { reference: taken } })
  created.value = `Shipment 2026-119 goes to ${sent.to}${sent.reference && `, reference ${sent.reference}`}.`
})

const answer = `POST /v1/timetables 502
upstream answered with 0 bytes after 30.0 s
request 7f3a-c2`

const questions = [
  { ask: 'When does a change of the price count?', answer: 'For every order that comes in after you saved it. Orders that are already confirmed keep the price they were confirmed with, also when their quantity changes later.' },
  { ask: 'Who sees that I closed an order?', answer: 'Everybody who follows it, and the customer once the invoice is out. The history of the order says who did it and when.' },
  { ask: 'Can I take a delivery note back?', answer: 'Until the goods have left. After that write a return: it corrects the stock and the invoice in one step.' },
]

const waiting = ref(false)
const loaded = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function load(now: boolean) {
  if (!now || loaded.value || waiting.value) return
  waiting.value = true
  timer = setTimeout(() => { waiting.value = false; loaded.value = true }, 1200)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <section>
    <h2>The terms of a customer</h2>
    <Card title="Lindqvist Boats" description="Customer since 2019" class="narrow">
      <template #actions><Button size="sm" variant="ghost" @click="turnAll">{{ all ? 'Close all' : 'Open all' }}</Button></template>
      <Disclosure v-for="part in parts" :key="part.key" :open="open[part.key] ?? false" :label="part.label" :hint="part.hint" :level="3" @update:open="open[part.key] = $event">
        <template v-if="part.missing" #hint><Badge variant="warning">{{ part.missing }}</Badge></template>
        <p v-for="line in part.lines" :key="line" class="text">{{ line }}</p>
      </Disclosure>
    </Card>
  </section>
  <section>
    <h2>The options of a shipment, out of the way</h2>
    <form class="narrow form" v-bind="form">
      <Field label="Ship to"><Input v-model="to" name="ship-to" required /></Field>
      <Disclosure quiet label="More about the shipment" :hint="set">
        <div class="form">
          <Field label="Their reference" :error="errors['reference']"><Input v-model="reference" name="reference" /></Field>
          <div>
            <Checkbox v-model="partly" label="Send in parts" />
            <Checkbox v-model="quietly" label="No mail to the customer" />
          </div>
        </div>
      </Disclosure>
      <div><Button type="submit" variant="primary" :loading="busy" :done="done" data-action="createShipment">Create shipment</Button></div>
      <p class="text" role="status">{{ error || created }}</p>
    </form>
  </section>
  <section>
    <h2>The detail behind a sentence</h2>
    <div class="narrow">
      <p class="text">The timetable was not imported. The old one from Dec 14 stays in use.</p>
      <Disclosure quiet label="What the server answered"><pre class="answer">{{ answer }}</pre></Disclosure>
    </div>
  </section>
  <section>
    <h2>Questions, one open at a time</h2>
    <div class="narrow">
      <Disclosure v-for="(question, index) in questions" :key="question.ask" group="questions" :open="index === 0" :label="question.ask" :level="3"><p class="text">{{ question.answer }}</p></Disclosure>
    </div>
  </section>
  <section>
    <h2>Agreements, the older ones read when somebody opens them</h2>
    <div class="narrow">
      <Disclosure label="Agreements about noise, night work and the crane way between hall 3 and hall 4" hint="Signed on Dec 2, ends with the year"><p class="text">Between 22:00 and 6:00 only the small crane.</p></Disclosure>
      <Disclosure label="Insurance"><template #hint><Badge variant="warning">Ends on Jan 4</Badge></template><p class="text">Transport up to €250,000. The new certificate was asked for on Dec 14.</p></Disclosure>
      <Disclosure label="Older agreements" hint="12" @update:open="load">
        <Skeleton :loading="waiting" :lines="3"><p v-if="loaded" class="text">Frame contract 2023, frame contract 2021, and 10 annexes. All of them have ended.</p></Skeleton>
        <span class="ui-visually-hidden" role="status">{{ loaded ? '12 older agreements' : '' }}</span>
      </Disclosure>
    </div>
  </section>
</template>

<style scoped>
.narrow { max-width: 34rem; }
.form { display: grid; gap: var(--ui-space-4); }
.text { color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-wrap: pretty; }
.text + .text { margin-block-start: var(--ui-space-1); }
.answer { margin: 0; padding: var(--ui-space-3); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); color: var(--ui-ink-2); overflow-x: auto; }
</style>
