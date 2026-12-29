<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../../Badge/Badge.vue'
import { formatClock, formatDay, plus, startOf, today } from '../../dates'
import { formatCurrency } from '../../format'
import { useNow } from '../../now'
import Switch from '../../Switch/Switch.vue'
import { allDates, clockIn, nextDates, type Recurrence } from './recurrence'
import RecurrenceField from './RecurrenceField.vue'
import RuleDates from './RuleDates.vue'
import { recurrenceText } from './words'

const { t, locale } = useI18n()
const now = today()
const clock = useNow()

const matcher = ref<Recurrence>({ every: 'week', days: [1, 2, 3, 4, 5], times: ['09:30'] })
const on = ref(true)
const invoice = ref<Recurrence>({ every: 'month', interval: 3, days: [1], times: [], from: plus(startOf(now, 'month'), { months: 1 }), count: 8 })
const each = 1840
const amount = (sum: number): string => formatCurrency(sum, locale.value, 'EUR')
/** What the contract is about, from its first invoice to its last one; one without an end has no sum. */
const total = computed(() => {
  const count = allDates(invoice.value, now)?.length
  if (count === 0) return { text: 'No invoice falls between these two days.' }
  if (count !== undefined) return { text: `${count} ${count === 1 ? 'invoice' : 'invoices'} of ${amount(each)}, in all`, sum: amount(count * each) }
  return { text: `An invoice of ${amount(each)} each time${invoice.value.until ? '' : ', until somebody ends the contract'}.` }
})
const count = ref<Recurrence>({ every: 'year', month: 12, days: [31], times: [] })
const watering = ref<Recurrence>({ every: 'week', interval: 2, days: [2, 5], times: ['06:30', '19:00'], from: now })

const meeting: Recurrence = { every: 'month', days: [{ nth: -1, weekday: 5 }], times: ['14:00'] }
const others: { name: string; rule: Recurrence; off?: boolean }[] = [
  { name: 'Freight papers', rule: { every: 'day', days: [], times: ['06:20', '08:40', '15:10'] } },
  { name: 'Night check of the engines', rule: { every: 'week', days: [2, 4], times: ['02:00'] } },
  { name: 'Works council', rule: meeting },
  { name: 'Guest reviews', rule: { every: 'week', days: [5], times: ['16:00'] }, off: true },
]
function soon(rule: Recurrence): string {
  const [next] = nextDates(rule, clockIn(clock.value), 1)
  return next ? `${formatDay(next.day, locale.value, { weekday: 'short', day: 'numeric', month: 'short', ...(next.day.slice(0, 4) === now.slice(0, 4) ? {} : { year: 'numeric' }) })}, ${formatClock(next.time!, locale.value)}` : ''
}
</script>

<template>
  <section class="preview">
    <h2>When an agent matches the invoices, and whether it does</h2>
    <Switch v-model="on" label="Runs on its own" />
    <RecurrenceField v-model="matcher" class="under" :off="!on" zone="Europe/Berlin" />
  </section>
  <section>
    <h2>A maintenance contract, billed every three months</h2>
    <RecurrenceField v-model="invoice" :times="false" span :units="['week', 'month', 'year']" :next="4">
      <p>{{ total.text }} <strong v-if="total.sum">{{ total.sum }}</strong></p>
    </RecurrenceField>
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
    <h2>What runs when</h2>
    <ul class="plans">
      <li v-for="{ name, rule, off } in others" :key="name" :data-off="off"><strong>{{ name }}</strong><span class="rule">{{ recurrenceText(rule, t, locale, { today: now }) }}</span><Badge v-if="off">Off</Badge><span v-else class="when">{{ soon(rule) }}</span></li>
    </ul>
  </section>
  <section>
    <h2>The next meetings of the works council</h2>
    <RuleDates :rule="meeting" :count="4" />
  </section>
</template>

<style scoped>
/* On the part and not by its place in the section: an example is cut out without that. */
.under { margin-block-start: var(--ui-space-4); }
.plans { display: grid; grid-template-columns: auto 1fr auto; max-width: 48rem; margin: 0; padding: 0; list-style: none; }
.plans > li { display: grid; grid-template-columns: subgrid; grid-column: 1 / -1; align-items: baseline; gap: var(--ui-space-1) var(--ui-space-6); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.plans > li > :last-child { justify-self: end; }
.rule { color: var(--ui-ink-2); }
.when { color: var(--ui-muted); font-size: var(--ui-text-sm); white-space: nowrap; }
.plans > [data-off] > :is(strong, .rule) { color: var(--ui-muted); }
@media (max-width: 40rem) {
  /* The name with what comes next, the rule under both. */
  .plans { grid-template-columns: 1fr auto; }
  .rule { grid-row: 2; grid-column: 1 / -1; }
}
.plans strong { font-weight: var(--ui-weight-medium); }
</style>
