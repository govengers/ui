<script setup lang="ts">
import { computed, defineComponent, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from './Button/Button.vue'
import Icon from './Icon/Icon.vue'
import { own, useChanged } from './changed'
import { formatCurrency } from './format'

const { locale } = useI18n()
const money = (value: number, signDisplay: 'auto' | 'exceptZero' = 'auto') => formatCurrency(value, locale.value, 'EUR', { signDisplay })

const lines = ref([
  { id: 'BR-2210', name: 'Angle bracket 60 x 60, galvanised', pack: 50, quantity: 3, price: 0.42 },
  { id: 'SC-0418', name: 'Wood screw 4 x 40', pack: 200, quantity: 5, price: 0.031 },
  { id: 'TP-1500', name: 'Table plate 1500 x 800, oak', pack: 1, quantity: 4, price: 118 },
  { id: 'LK-0077', name: 'Cam lock with key', pack: 10, quantity: 2, price: 3.6 },
])
type Line = (typeof lines.value)[number]
const sum = (line: Line) => line.quantity * line.pack * line.price
const net = computed(() => lines.value.reduce((total, line) => total + sum(line), 0))
const vat = computed(() => net.value * 0.19)
const gross = computed(() => net.value + vat.value)
const step = (line: Line, by: number) => own(() => { line.quantity += by })
const { before } = useChanged(gross)

/** One figure in a list: each watches its own value. */
const Amount = defineComponent((props: { value: number }) => {
  const { changed } = useChanged(() => props.value)
  return () => h('span', { class: { 'ui-changed': changed.value } }, money(props.value))
}, { props: ['value'] })

const note = ref('')
function colleague() {
  lines.value[0]!.quantity += 1
  note.value = 'Tomasz Wrona added 50 angle brackets.'
}
</script>

<template>
  <section>
    <h2>An order, while its quantities are changed</h2>
    <ul class="lines">
      <li v-for="line in lines" :key="line.id" class="line">
        <span class="name">{{ line.name }}<span class="muted">{{ line.id }}, {{ line.pack === 1 ? 'single' : `packs of ${line.pack}` }}</span></span>
        <span class="stepper">
          <Button :label="`One less: ${line.name}`" variant="ghost" :disabled="line.quantity === 1" @click="step(line, -1)"><template #icon><Icon name="minus" /></template></Button>
          <output>{{ line.quantity }}</output>
          <Button :label="`One more: ${line.name}`" variant="ghost" @click="step(line, 1)"><template #icon><Icon name="plus" /></template></Button>
        </span>
        <Amount class="sum" :value="sum(line)" />
      </li>
    </ul>
    <dl class="totals">
      <dt>Net</dt><dd>{{ money(net) }}</dd>
      <dt>VAT 19%</dt><dd>{{ money(vat) }}</dd>
      <dt class="gross">To pay</dt>
      <dd class="gross"><Transition name="ui-swap"><span v-if="before !== undefined" class="muted">{{ money(gross - before, 'exceptZero') }}</span></Transition> <Amount :value="gross" /></dd>
    </dl>
  </section>
  <section>
    <h2>The same change by somebody else</h2>
    <div class="other">
      <Button @click="colleague">Let a colleague add a pack</Button>
      <p class="muted" role="status">{{ note }}</p>
    </div>
  </section>
</template>

<style scoped>
.lines, .totals { max-width: 46rem; margin: 0; }
.lines { padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
.line { display: grid; grid-template-columns: minmax(0, 1fr) auto 7rem; align-items: center; gap: var(--ui-space-2) var(--ui-space-5); padding-block: var(--ui-space-2); }
.line + .line { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.name { display: grid; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-normal); }
.stepper { display: inline-flex; align-items: center; }
.stepper output { min-width: 3ch; text-align: center; }
.sum { justify-self: end; }
.totals { display: grid; grid-template-columns: 1fr 12.5rem; gap: var(--ui-space-2) var(--ui-space-5); padding-block-start: var(--ui-space-3); }
.totals dt { text-align: end; }
.totals dd { display: flex; justify-content: flex-end; align-items: baseline; gap: var(--ui-space-3); margin: 0; }
.totals dt:not(.gross) { color: var(--ui-muted); }
.gross { font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.other { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
@media (max-width: 40rem) {
  .line { grid-template-columns: minmax(0, 1fr) auto; }
  .name { grid-column: 1 / -1; }
}
</style>
