<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import RangePicker from './RangePicker.vue'
import { anyTime, calendarRange, comparedRange, rangeToDays, type Comparison, type TimeRange } from './range'
import { daysBetween, formatDay, plus, startOf, today, type Day } from '../../dates'
import { formatCurrency, formatPercent } from '../../format'

const { locale } = useI18n()
const now = today()

/** Payments of a sailing school: what came in on the last 500 days, always the same for the same day. */
const paid = (day: Day): number => (Date.parse(day) / 86_400_000 * 7919) % 97 > 38 ? 41.5 + ((Date.parse(day) / 86_400_000) * 6151) % 388 : 0
function sum(range: TimeRange): number {
  const { from = plus(now, { days: -500 }), to = now } = rangeToDays(range)
  const last = to > now ? now : to
  let total = 0
  for (let day = from; day <= last; day = plus(day, { days: 1 })) total += paid(day)
  return total
}
const money = (amount: number): string => formatCurrency(amount, locale.value, 'EUR')
const preview = ref<InstanceType<typeof RangePicker> | null>(null)
const range = ref<TimeRange>(calendarRange('thisMonth'))
const total = computed(() => sum(range.value))

const report = ref<TimeRange>(calendarRange('lastMonth'))
const comparison = ref<Comparison>('previous')
const before = computed(() => comparedRange(report.value, comparison.value))
/** A share of nothing is no number: a day after one without a payment is told in words. */
const change = computed(() => {
  if (!before.value) return ''
  const [is, was] = [sum(report.value), sum(before.value)]
  if (was === 0) return is === 0 ? ', nothing the time before either' : ', nothing the time before'
  return is === was ? ', the same as before' : `, ${is > was ? 'up' : 'down'} ${formatPercent(Math.abs(is / was - 1), locale.value, 1)} from ${money(was)}`
})

const events = ref<TimeRange>({ from: { relative: '-1h' }, to: '' })
const created = ref<TimeRange>({ ...anyTime })
const due = ref<TimeRange>({ from: now, to: plus(now, { days: 13 }) })
/** Rows in the browser compare days; a server gets `rangeToConditions(field, range)`. */
const inside = (day: Day, range: TimeRange): boolean => {
  const { from, to } = rangeToDays(range)
  return (!from || day >= from) && (!to || day <= to)
}
const invoices = ([
  ['SK-2219', 'Skipper course, Aleksandra Wiśniewska-Kowalczyk', 1285, -31, -1],
  ['SK-2226', 'Berth 14, Bo Li', 412.5, -24, 6],
  ['SK-2231', 'Dinghy hire, Reuter family', 96, -9, 5],
  ['SK-2234', 'Night sailing for two, Marta Oduya', 238.4, -3, 11],
  ['SK-2235', 'Winter storage, Harbour Rowing Club', 1960.75, -1, 29],
] as const).map(([number, name, amount, created, due]) => ({ number, name, amount, created: plus(now, { days: created }), due: plus(now, { days: due }) }))
const open = computed(() => invoices.filter((invoice) => inside(invoice.created, created.value) && inside(invoice.due, due.value)).sort((a, b) => a.due.localeCompare(b.due)))
const season = startOf(now, 'year')
const sailed = ref<TimeRange>(calendarRange('thisMonth'))

// Opened on load, so that one sees what is in it; not while somebody is typing already.
onMounted(() => setTimeout(() => matchMedia('(min-width: 62rem)').matches && document.activeElement === document.body && void preview.value?.open(), 300))
</script>

<template>
  <section class="preview">
    <h2>What came in, and when</h2>
    <div class="head">
      <RangePicker ref="preview" v-model="range" />
      <p class="sum"><strong>{{ money(total) }}</strong> paid by card</p>
    </div>
  </section>
  <section>
    <h2>A report: always a range, step by step, compared with another</h2>
    <div class="head">
      <RangePicker v-model="report" v-model:comparison="comparison" required steps />
      <p class="sum"><strong>{{ money(sum(report)) }}</strong>{{ change }}</p>
    </div>
  </section>
  <section>
    <h2>Open invoices, by the day they were written and the day they are due</h2>
    <div class="head">
      <RangePicker v-model="created" label="Created" sync-query="created" />
      <RangePicker v-model="due" label="Due" sync-query="due" :presets="['today', 'thisWeek', 'thisMonth', { key: 'fortnight', label: 'The next 14 days', range: { from: now, to: plus(now, { days: 13 }) } }]" :min="now" />
    </div>
    <ul v-if="open.length > 0" class="invoices">
      <li v-for="invoice in open" :key="invoice.number"><span>{{ invoice.name }}</span><span class="when">due {{ formatDay(invoice.due, locale, { day: 'numeric', month: 'short' }) }}</span><span class="amount">{{ money(invoice.amount) }}</span></li>
    </ul>
    <p v-else class="sum none">No open invoice in this time.</p>
  </section>
  <section>
    <h2>To the minute, for events</h2>
    <RangePicker v-model="events" granularity="minute" />
  </section>
  <section>
    <h2>A range of your own among the choices</h2>
    <RangePicker v-model="sailed" :presets="['thisMonth', 'lastMonth', { key: 'season', label: `The season, ${daysBetween(plus(season, { months: 3 }), plus(season, { months: 9 }))} days`, range: { from: plus(season, { months: 3 }), to: plus(season, { months: 9, days: -1 }) } }]" :max="now" />
  </section>
</template>

<style scoped>
@media (min-width: 62rem) {
  /* While it is open the examples below stand under it. */
  .preview:has(:popover-open) { min-height: 33rem; }
}
.head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3) var(--ui-space-4); }
.sum { color: var(--ui-ink-2); }
.sum strong { color: var(--ui-ink); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.none { margin-block-start: var(--ui-space-4); }
.invoices { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; max-width: 40rem; margin: var(--ui-space-3) 0 0; padding: 0; list-style: none; }
.invoices > li { display: grid; grid-template-columns: subgrid; grid-column: 1 / -1; gap: var(--ui-space-4); padding-block: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
.when { color: var(--ui-muted); }
.amount { text-align: end; font-variant-numeric: tabular-nums; }
/* A phone with large letters: when it is due goes under the name. */
@media (max-width: 18rem) {
  .invoices { grid-template-columns: minmax(0, 1fr) auto; }
  .invoices > li { row-gap: 0; }
  .when { grid-row: 2; grid-column: 1; }
}
</style>
