<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { plus, startOf, today } from '../../dates'
import { formatCurrency } from '../../format'
import Switch from '../../Switch/Switch.vue'
import { nextDates, type Recurrence } from './recurrence'
import RecurrenceField from './RecurrenceField.vue'
import RuleDates from './RuleDates.vue'
import { recurrenceText } from './words'

const { t, locale } = useI18n()
const now = today()

const matcher = ref<Recurrence>({ every: 'week', days: [1, 2, 3, 4, 5], times: ['09:30'] })
const on = ref(true)
const invoice = ref<Recurrence>({ every: 'month', interval: 3, days: [1], times: [], from: plus(startOf(now, 'month'), { months: 1 }), count: 8 })
const total = computed(() => nextDates(invoice.value, { day: now }, 99).length)
const count = ref<Recurrence>({ every: 'year', month: 12, days: [31], times: [] })
const watering = ref<Recurrence>({ every: 'week', interval: 2, days: [2, 5], times: ['06:30', '19:00'], from: now })

const others: { name: string; rule: Recurrence; off?: boolean }[] = [
  { name: 'Freight papers', rule: { every: 'day', days: [], times: ['06:20', '08:40', '15:10'] } },
  { name: 'Night check of the engines', rule: { every: 'week', days: [2, 4], times: ['02:00'] } },
  { name: 'Works council', rule: { every: 'month', days: [{ nth: -1, weekday: 5 }], times: ['14:00'] } },
  { name: 'Guest reviews', rule: { every: 'week', days: [5], times: ['16:00'] }, off: true },
]
</script>

<template>
  <section class="preview">
    <h2>When an agent matches the invoices, and whether it does</h2>
    <Switch v-model="on" label="Runs on its own" />
    <RecurrenceField v-model="matcher" :off="!on" />
  </section>
  <section>
    <h2>A maintenance contract, billed every three months</h2>
    <RecurrenceField v-model="invoice" :times="false" span :units="['week', 'month', 'year']" :next="4" />
    <p>{{ total }} invoices of {{ formatCurrency(1840, locale, 'EUR') }}, {{ formatCurrency(total * 1840, locale, 'EUR') }} in all.</p>
  </section>
  <section>
    <h2>Stock count, once a year</h2>
    <RecurrenceField v-model="count" :times="false" :units="['month', 'year']" :next="2" />
  </section>
  <section>
    <h2>Every second week, twice a day</h2>
    <RecurrenceField v-model="watering" />
  </section>
  <section>
    <h2>The sentence alone, in a list</h2>
    <ul class="plans">
      <li v-for="{ name, rule, off } in others" :key="name"><strong>{{ name }}</strong><span>{{ recurrenceText(rule, t, locale, { off }) }}</span></li>
    </ul>
    <RuleDates :rule="others[2]!.rule" :count="4" />
  </section>
</template>

<style scoped>
section > * + * + * { margin-block-start: var(--ui-space-4); }
.plans { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
.plans > li { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); max-width: 40rem; }
.plans strong { font-weight: var(--ui-weight-medium); }
</style>
