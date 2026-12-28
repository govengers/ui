<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import RangePicker from './RangePicker.vue'
import { anyTime, calendarRange, comparedRange, rangeToConditions, rangeToDays, type Comparison, type TimeRange } from './range'
import { daysBetween, plus, startOf, today, type Day } from '../../dates'
import { formatCurrency } from '../../format'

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
const change = computed(() => (before.value ? sum(report.value) / sum(before.value) - 1 : 0))

const events = ref<TimeRange>({ from: { relative: '-1h' }, to: '' })
const created = ref<TimeRange>({ ...anyTime })
const due = ref<TimeRange>({ from: now, to: plus(now, { days: 13 }) })
const conditions = computed(() => rangeToConditions('dueAt', due.value))
const season = startOf(now, 'year')

// Opened on load, so that a picture shows what is in it.
onMounted(() => setTimeout(() => matchMedia('(min-width: 62rem)').matches && void preview.value?.open(), 300))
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
      <p class="sum"><strong>{{ money(sum(report)) }}</strong>{{ before ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change * 100).toFixed(1)} % from ${money(sum(before))}` : '' }}</p>
    </div>
  </section>
  <section>
    <h2>Two of them in one list, in the address</h2>
    <div class="head">
      <RangePicker v-model="created" label="Created" sync-query="created" />
      <RangePicker v-model="due" label="Due" sync-query="due" :presets="['today', 'thisWeek', 'thisMonth', { key: 'fortnight', label: 'The next 14 days', range: { from: now, to: plus(now, { days: 13 }) } }]" :min="now" />
    </div>
    <pre class="json">{{ conditions.map((each) => JSON.stringify(each)).join('\n') || 'no condition' }}</pre>
  </section>
  <section>
    <h2>To the minute, for events</h2>
    <RangePicker v-model="events" granularity="minute" />
  </section>
  <section>
    <h2>A range of your own among the choices</h2>
    <RangePicker v-model="range" :presets="['thisMonth', 'lastMonth', { key: 'season', label: `The season, ${daysBetween(plus(season, { months: 3 }), plus(season, { months: 9 }))} days`, range: { from: plus(season, { months: 3 }), to: plus(season, { months: 9, days: -1 }) } }]" :max="now" />
  </section>
</template>

<style scoped>
@media (min-width: 62rem) {
  .preview { min-height: 33rem; }
}
.head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3) var(--ui-space-4); }
.sum { color: var(--ui-ink-2); }
.sum strong { color: var(--ui-ink); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
.json { max-width: 40rem; margin-block-start: var(--ui-space-3); padding: var(--ui-space-3); white-space: pre-wrap; word-break: break-word; background: var(--ui-sunk); border-radius: var(--ui-radius-control); font-size: var(--ui-text-xs); }
</style>
