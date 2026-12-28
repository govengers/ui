<script setup lang="ts">
import { h, ref, type VNode } from 'vue'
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
const refusedAt = (what: string) => { byHand.value.push(what) }
const copiedAt = (what: string) => { byHand.value = byHand.value.filter((each) => each !== what) }
/** Ready to be copied by key: it has the focus, and all of it is selected. */
function ByHand({ value, label }: { value: string; label: string }) {
  const take = ({ el }: VNode) => { const field = (el as HTMLElement).querySelector('input')!; field.focus(); field.select() }
  return h(Input, { modelValue: value, 'aria-label': label, name: 'byHand', readonly: true, onVnodeMounted: take })
}
ByHand.props = ['value', 'label']
const link = 'https://books.example/invoices/2026-0417'
const audit = 'https://books.example/audit/2026'
const auditor = ref<InstanceType<typeof Input> | null>(null)
const key = 'bk_live_5r9wTq2ZxN7cVd41'
/** A clipboard that refuses, for as long as one click runs: the button asks for it in there. */
function refuse() {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('refused')) } })
}
function allow() {
  Reflect.deleteProperty(navigator, 'clipboard')
}
</script>

<template>
  <section>
    <h2>Paying a bill in the bank's own form</h2>
    <Card class="narrow" title="Pay by transfer">
      <dl class="facts">
        <div v-for="{ what, shown, copied, label } in payment" :key="what">
          <dt>{{ what }}</dt>
          <dd class="whole"><ByHand v-if="byHand.includes(what)" :value="copied ?? shown" :label="what" /><template v-else>{{ shown }}</template></dd>
          <dd><CopyButton :value="copied ?? shown" :label="label" icon-only @failed="refusedAt(what)" @copied="copiedAt(what)" /></dd>
        </div>
      </dl>
    </Card>
  </section>
  <section>
    <h2>A key that is shown once</h2>
    <div class="key"><ByHand v-if="byHand.includes('key')" :value="key" label="Key" /><code v-else class="whole">{{ key }}</code></div>
    <div class="row">
      <CopyButton :value="key" label="Copy key" variant="primary" size="md" @failed="refusedAt('key')" @copied="copiedAt('key')" />
      <span class="hint" role="status">{{ byHand.includes('key') ? 'Copy the key by hand before you leave this page.' : '' }}</span>
    </div>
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
    <CopyButton value="" label="Copy sharing link" icon="link" variant="secondary" size="md" reason="The link comes with the first version you share." />
  </section>
  <section>
    <h2>Where the browser refuses, it says so until the next press</h2>
    <div class="row row--end narrow" @click.capture="refuse" @click="allow">
      <Field label="Link for the auditor" class="grow"><Input ref="auditor" :model-value="audit" name="auditorLink" readonly /></Field>
      <CopyButton :value="audit" label="Copy auditor link" icon="link" variant="secondary" size="md" @failed="auditor?.focus(); auditor?.select()" />
    </div>
    <p class="value under" @click.capture="refuse" @click="allow"><ByHand v-if="byHand.includes('number')" value="2026-0417" label="Invoice number" /><template v-else>2026-0417</template> <CopyButton value="2026-0417" label="Copy invoice number" icon-only @failed="refusedAt('number')" /></p>
  </section>
</template>

<style scoped>
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.row--end { align-items: end; }
.narrow { max-width: 32rem; }
/* On a phone the field has a line of its own: the end of a link tells which one it is. */
.grow { flex: 1 1 20rem; min-width: 0; }
.whole { user-select: all; overflow-wrap: anywhere; }
.key { max-width: 20rem; margin: 0 0 var(--ui-space-3); }
.hint { font-size: var(--ui-text-sm); }
p.under { margin-block-start: var(--ui-space-3); }
.value { flex-wrap: wrap; margin: 0; display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.facts { margin: 0; }
.facts div { display: flex; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-touch-min); padding-block: var(--ui-space-1); }
.facts div + div { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.facts dt { flex: none; width: 5rem; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.facts dd { margin: 0; font-weight: var(--ui-weight-medium); }
.facts dd:has(> .ui-input) { flex: 1; }
/* The icon ends where the line ends, not the room around it. */
.facts dd:last-child { margin-inline: auto calc(-1 * var(--ui-space-2)); }
@media (width < 30rem) {
  .facts div { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--ui-space-3); row-gap: 0; }
  .facts dt { width: auto; }
  .facts dd:last-child { grid-area: 1 / 2 / span 2; }
}
</style>
