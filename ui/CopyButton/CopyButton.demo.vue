<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import CopyButton from './CopyButton.vue'

/** What stands on the page, and what a bank's form takes: without spaces, points and signs. */
const payment = [
  { what: 'Recipient', shown: 'Weserpapier GmbH', label: 'Copy recipient' },
  { what: 'IBAN', shown: 'DE89 3704 0044 0532 0130 00', copied: 'DE89370400440532013000', label: 'Copy IBAN' },
  { what: 'Amount', shown: '2.214,36 €', copied: '2214,36', label: 'Copy amount' },
  { what: 'Reference', shown: 'RE-88214', label: 'Copy reference' },
]
/** Where the browser refused, the value itself stands there, for that is what the bank takes. */
const byHand = ref<string[]>([])
const link = 'https://books.example/invoices/2026-0417'
const key = 'bk_live_5r9wTq2ZxN7cVd41'

// The refused state stands still here: one press against a clipboard that refuses. The button calls
// it while the click runs, so the page has its own clipboard back at once.
const refused = ref<HTMLElement | null>(null)
onMounted(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('refused')) } })
  refused.value?.querySelectorAll('button').forEach((button) => button.click())
  Reflect.deleteProperty(navigator, 'clipboard')
})
</script>

<template>
  <section>
    <h2>Paying a bill in the bank's own form</h2>
    <Card class="narrow" title="Pay by transfer">
      <dl class="facts">
        <div v-for="{ what, shown, copied, label } in payment" :key="what">
          <dt>{{ what }}</dt>
          <dd class="whole">{{ byHand.includes(what) ? copied ?? shown : shown }}</dd>
          <dd><CopyButton :value="copied ?? shown" :label="label" icon-only @failed="byHand.push(what)" @copied="byHand = byHand.filter((each) => each !== what)" /></dd>
        </div>
      </dl>
    </Card>
  </section>
  <section>
    <h2>What the view is for: a key that is shown once</h2>
    <p class="key"><code class="whole">{{ key }}</code></p>
    <CopyButton :value="key" label="Copy key" variant="primary" size="md" />
  </section>
  <section>
    <h2>Beside a field that can be selected by hand</h2>
    <div class="row row--end narrow">
      <Field label="Link for the customer" class="grow"><Input :model-value="link" name="customerLink" readonly /></Field>
      <CopyButton :value="link" label="Copy link" icon="link" variant="secondary" size="md" />
    </div>
  </section>
  <section>
    <h2>Quiet, at the end of a line</h2>
    <p class="value">Shipment 00340434161094042557 <CopyButton value="00340434161094042557" label="Copy number" /></p>
  </section>
  <section>
    <h2>There is nothing to copy yet</h2>
    <CopyButton value="" label="Copy link" icon="link" variant="secondary" size="md" reason="The link comes with the first version you share." />
  </section>
  <section>
    <h2>The browser refused: it says so until the next press</h2>
    <div ref="refused" class="row">
      <CopyButton :value="link" label="Copy link" variant="secondary" size="md" />
      <span class="value">2026-0417 <CopyButton value="2026-0417" label="Copy invoice number" icon-only /></span>
    </div>
  </section>
</template>

<style scoped>
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.row--end { align-items: end; }
.narrow { max-width: 32rem; }
/* On a phone the field has a line of its own: the end of a link tells which one it is. */
.grow { flex: 1 1 20rem; min-width: 0; }
.whole { user-select: all; overflow-wrap: anywhere; }
.key { margin: 0 0 var(--ui-space-3); }
.value { flex-wrap: wrap; margin: 0; display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.facts { margin: 0; }
.facts div { display: flex; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-touch-min); padding-block: var(--ui-space-1); }
.facts div + div { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.facts dt { flex: none; width: 5rem; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.facts dd { margin: 0; font-weight: var(--ui-weight-medium); }
/* The icon ends where the line ends, not the room around it. */
.facts dd:last-child { margin-inline: auto calc(-1 * var(--ui-space-2)); }
@media (width < 30rem) {
  .facts div { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-3); row-gap: 0; }
  .facts dt { width: auto; }
  .facts dd:last-child { grid-area: 1 / 2 / span 2; }
}
</style>
