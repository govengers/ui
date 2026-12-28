<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Field from '../Field/Field.vue'
import { formatCurrency } from '../format'
import RadioGroup, { type RadioOption } from './RadioGroup.vue'

const { locale } = useI18n()
const euro = (cents: number) => formatCurrency(cents / 100, locale.value, 'EUR')

const goods = 21460
const ways = [
  { value: 'express', label: 'Express', description: 'Thursday, 7 January, before noon', cents: 1840 },
  { value: 'standard', label: 'Standard', description: 'Monday, 11 January', cents: 690 },
  { value: 'counter', label: 'Pick up', description: 'Today from 14:00, counter 3', cents: 0 },
]
const way = ref<string | number | null>('standard')
const delivery = computed(() => ways.find(({ value }) => value === way.value)!.cents)
const deliveries = computed<RadioOption[]>(() => ways.map(({ cents, ...option }) => ({ ...option, detail: cents ? euro(cents) : 'Free' })))

const payment = ref<string | number | null>(30)
const terms: RadioOption[] = [
  { value: 0, label: 'In advance', description: 'The order starts when the money is there.' },
  { value: 30, label: '30 days', description: 'The usual terms for customers of more than a year.' },
  { value: -1, label: 'Direct debit', description: 'There is no signed mandate from this customer yet.', disabled: true },
]

const sheet = ref<string | number | null>('left')
const sheets: RadioOption[] = [{ value: 'left', label: 'Logo on the left' }, { value: 'right', label: 'Logo on the right' }]

const cover = ref<string | number | null>('band')
const covers: RadioOption[] = [{ value: 'plain', label: 'Plain' }, { value: 'middle', label: 'Centred' }, { value: 'band', label: 'Band' }, { value: 'dark', label: 'Dark' }]

const plan = ref<string | number | null>('team')
const reason = ref<string | number | null>(null)
</script>

<template>
  <section>
    <h2>Delivery of an order</h2>
    <div class="order">
      <Field label="How should it come?" group><RadioGroup v-model="way" name="delivery" layout="cards" :options="deliveries" /></Field>
      <dl class="sum">
        <div><dt>Goods</dt><dd>{{ euro(goods) }}</dd></div>
        <div><dt>Delivery</dt><dd>{{ euro(delivery) }}</dd></div>
        <div class="total"><dt>Total</dt><dd>{{ euro(goods + delivery) }}</dd></div>
      </dl>
    </div>
  </section>
  <section>
    <h2>Terms of payment, one of them not possible</h2>
    <Field label="Terms of payment" group><RadioGroup v-model="payment" name="terms" :options="terms" /></Field>
  </section>
  <section>
    <h2>A cost centre with its number</h2>
    <Field label="Cost centre" group class="facts">
      <RadioGroup model-value="4110" name="costCentre" :options="[{ value: '4110', label: 'Warehouse', detail: '4110' }, { value: '4120', label: 'Vehicles', detail: '4120' }, { value: '4390', label: 'Repairs and maintenance', detail: '4390' }]" />
    </Field>
  </section>
  <section>
    <h2>A layout chosen by its picture</h2>
    <Field label="Head of the invoice" group class="pictures">
      <RadioGroup v-model="sheet" name="sheet" layout="cards" :options="sheets">
        <template #extra="{ option }"><span class="sheet" :data-logo="option.value"><i /><i /><i /><i /></span></template>
      </RadioGroup>
    </Field>
  </section>
  <section>
    <h2>How something looks, by its picture alone</h2>
    <Field label="Cover of the report" group class="covers">
      <RadioGroup v-model="cover" name="cover" layout="pictures" :options="covers">
        <template #extra="{ option }"><span class="cover" :data-cover="option.value"><i /><i /></span></template>
      </RadioGroup>
    </Field>
  </section>
  <section>
    <h2>Wrong, missing and locked</h2>
    <div class="row">
      <Field label="Plan" group error="Team needs a billing address first.">
        <RadioGroup v-model="plan" name="plan" :options="[{ value: 'solo', label: 'Solo' }, { value: 'team', label: 'Team' }]" />
      </Field>
      <Field label="Why does it go back?" group required :error="reason === null ? 'Choose a reason.' : undefined">
        <RadioGroup v-model="reason" name="reason" :options="[{ value: 'broken', label: 'Broken on arrival' }, { value: 'wrong', label: 'Not what was ordered' }]" />
      </Field>
      <Field label="Region" group hint="Set by your administrator.">
        <RadioGroup model-value="eu" name="region" :options="[{ value: 'eu', label: 'Europe' }, { value: 'us', label: 'North America' }]" disabled />
      </Field>
    </div>
  </section>
</template>

<style scoped>
.order { max-width: 44rem; }
.sum { margin: var(--ui-space-5) 0 0; font-size: var(--ui-text-sm); }
.sum div { display: flex; justify-content: space-between; padding-block: var(--ui-space-1); color: var(--ui-muted); }
.sum dd { margin: 0; }
.sum .total { margin-top: var(--ui-space-1); padding-top: var(--ui-space-2); border-top: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink); font-weight: var(--ui-weight-semibold); font-size: var(--ui-text-md); }
.facts { max-width: 20rem; }
.pictures { max-width: 30rem; }
.covers { max-width: 34rem; }
.cover { display: grid; align-content: end; gap: var(--ui-space-2); aspect-ratio: 4 / 3; padding: var(--ui-space-3); background: var(--ui-surface-2); }
.cover i { height: var(--ui-space-1); background: var(--ui-ink-2); }
.cover i:first-child { width: 60%; height: var(--ui-space-3); background: var(--ui-ink); }
.cover[data-cover="middle"] { align-content: center; justify-items: center; }
.cover[data-cover="middle"] i { width: 40%; }
.cover[data-cover="dark"] { align-content: start; background: var(--ui-chrome); }
.cover[data-cover="dark"] i { background: var(--ui-on-chrome); }
.cover[data-cover="band"] { border-block-start: var(--ui-space-8) solid var(--ui-accent); }
.row { display: flex; flex-wrap: wrap; gap: var(--ui-space-6) var(--ui-space-10); align-items: flex-start; }
.sheet { display: grid; grid-template-columns: 1fr 1fr; gap: var(--ui-space-1); width: 5rem; padding: var(--ui-space-2); background: var(--ui-paper); border: 1px solid var(--ui-paper-line); forced-color-adjust: none; }
.sheet i { grid-column: 1 / -1; height: var(--ui-space-1); background: var(--ui-paper-line); }
.sheet i:first-child { grid-column: 1; height: var(--ui-space-3); background: var(--ui-on-paper); }
.sheet[data-logo="right"] i:first-child { grid-column: 2; }
</style>
