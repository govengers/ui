<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import { own } from '../changed'
import { rememberFocus } from '../focus'
import { formatCurrency, formatNumber, formatPercent } from '../format'
import Figure from './Figure.vue'

const { locale } = useI18n()
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR')
const percent = (value: number) => formatPercent(value, locale.value, 1)
const points = (value: number) => `${formatNumber(value * 100, locale.value, { maximumFractionDigits: 1 })} points`

const balance = ref(17714.3)
/** Wages and rent. What is left after them is what decides about a bill. */
const fixed = 11264.8
const bills = ref([
  { id: 'KM 8821', name: 'Kurierdienst Möwe', due: '4 days late', amount: 255.61 },
  { id: 'F 40552', name: 'Värmsund Bruk AB', due: 'due tomorrow', amount: 3180 },
  { id: '2026-318', name: 'Steuerbüro Petersen', due: 'due tomorrow', amount: 345.1 },
  { id: '261254', name: 'Papierkontor Eider', due: 'due Thursday', amount: 2191.98 },
])
const ticked = ref(['KM 8821', 'F 40552'])
const paying = computed(() => bills.value.filter(({ id }) => ticked.value.includes(id)).reduce((sum, { amount }) => sum + amount, 0))
const tick = (id: string, on: boolean) => own(() => { ticked.value = on ? [...ticked.value, id] : ticked.value.filter(other => other !== id) })
const payments = (count: number) => (count === 1 ? '1 payment' : `${count} payments`)
const sent = ref('')
/** What was going to leave has left: the number stays, and the bills are gone. */
function pay() {
  const back = rememberFocus()
  sent.value = `${payments(ticked.value.length)} sent, ${euro(paying.value)}.`
  balance.value -= paying.value
  bills.value = bills.value.filter(({ id }) => !ticked.value.includes(id))
  ticked.value = []
  void nextTick(back)
}

const stock = ref(28)
</script>

<template>
  <section>
    <h2>Which bills go out today</h2>
    <div class="pay">
      <Figure
        :key="sent" size="lg" :label="ticked.length === 0 ? 'Left after wages and rent' : `Left after ${payments(ticked.length)}, wages and rent`" :value="balance - paying - fixed" :format="euro"
        :note="`${euro(balance - paying)} on the account, ${euro(fixed)} leave on 4\u00a0January`"
      />
      <ul v-if="bills.length > 0">
        <li v-for="bill in bills" :key="bill.id">
          <Checkbox :model-value="ticked.includes(bill.id)" :name="bill.id" :description="`${bill.id}, ${bill.due}`" @update:model-value="tick(bill.id, $event === true)">{{ bill.name }}<span class="ui-visually-hidden">, {{ euro(bill.amount) }}</span></Checkbox>
          <span aria-hidden="true">{{ euro(bill.amount) }}</span>
        </li>
      </ul>
      <div v-if="bills.length > 0" class="sum">
        <Button variant="primary" :disabled="ticked.length === 0" data-action="payBills" @click="pay">Pay today</Button>
        <Figure v-if="ticked.length > 0" size="sm" align="end" still :label="payments(ticked.length)" :value="paying" :format="euro" />
      </div>
      <p v-else class="done">Every bill has gone out.</p>
      <p class="done" role="status">{{ sent }}</p>
    </div>
  </section>
  <section>
    <h2>How November went</h2>
    <div class="sizes">
      <Figure size="lg" label="Invoiced in November" :value="48310.4" :format="euro" :compare="{ value: 42980.75, label: 'in October' }" relative better="more" />
      <div class="row">
        <Figure size="sm" label="Orders" :value="318" :compare="{ value: 283, label: 'in October' }" better="more" />
        <Figure size="sm" label="Delivered on time" :value="0.942" :format="percent" :format-difference="points" :compare="{ value: 0.955, label: 'in October' }" better="more" />
        <Figure size="sm" label="Waiting for payment" :value="22707.85" :format="euro" :compare="{ value: 25810.25, label: 'a week ago' }" better="less" />
      </div>
    </div>
  </section>
  <section>
    <h2>Your change and somebody else's</h2>
    <div class="row">
      <Figure label="Lifting columns, 650 mm" :value="stock" unit="pcs" note="All reserved for MO-2204" />
      <div class="buttons">
        <Button :disabled="stock < 6" @click="own(() => { stock -= 6 })">Take 6 out</Button>
        <Button variant="ghost" @click="stock += 40">A delivery comes in</Button>
      </div>
    </div>
  </section>
  <section>
    <h2>A long amount, and one below zero</h2>
    <div class="sizes">
      <Figure size="lg" label="Orders in hand" :value="12481310.55" :format="euro" note="Until the end of March" />
      <Figure label="Result in November" :value="-4182.6" :format="euro" note="Before tax" />
      <Figure size="sm" label="Paid by card" :value="1920.4" :format="euro" note="41 payments" />
    </div>
  </section>
  <section>
    <h2>Loading, not known, not allowed</h2>
    <div class="row">
      <Figure label="Open invoices" :value="null" loading />
      <Figure label="Exchange rate gain" :value="null" note="The bank sends it in the evening." />
      <Figure label="Salaries" :value="null" missing="Only the management sees this" />
      <Figure label="Complaints" :value="0" note="Since 1 December" />
    </div>
  </section>
</template>

<style scoped>
.pay { display: grid; gap: var(--ui-space-5); max-width: 30rem; }
.pay ul { margin: 0; padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
.pay li { display: flex; justify-content: space-between; gap: var(--ui-space-4); padding-block: var(--ui-space-1); font-size: var(--ui-text-sm); }
.pay li > span { padding-block: calc((var(--ui-control-h) - 1lh) / 2); }
.sum { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-4); }
.done { margin: 0; color: var(--ui-muted); }
.done:empty { margin-block-start: calc(-1 * var(--ui-space-5)); }
.row { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-6) var(--ui-space-12); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); align-self: center; }
.sizes { display: grid; gap: var(--ui-space-6); }
</style>
