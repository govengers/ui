<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDay, plus, today } from '../../dates'
import Figure from '../../Figure/Figure.vue'
import { formatCurrency, formatPercent } from '../../format'
import { comparedPeriod, daysOf, kindOf, labelOf, monthsOf, periodOf, shiftPeriod, type Comparison, type Period, type PeriodMark } from './period'
import PeriodPicker from './PeriodPicker.vue'

const { t, locale } = useI18n()
const now = today()
const running = periodOf(now, 'month')
const money = (amount: number): string => formatCurrency(amount, locale.value, 'EUR')

/** A print shop: what it took in a month, always the same for the same month. The running one is not over. */
const taken = (month: Period): number => month > running ? 0 : 21_400 + (Number(month.slice(0, 4)) * 12 + Number(month.slice(5))) * 7919 % 9300 * (month === running ? 0.6 : 1)
const sum = (period: Period, starts = 1): number => {
  const { from, to } = daysOf(period, starts)
  let total = 0
  for (let month = from.slice(0, 7); month <= to.slice(0, 7); month = shiftPeriod(month, 1)) total += taken(month)
  return total
}

// ---- the VAT return: filed until the tenth of the next month ----
const first = shiftPeriod(running, -31)
const filed = (month: Period): string => plus(daysOf(month).to, { days: 5 + Number(month.slice(5)) % 5 })
function stateOf(month: Period): PeriodMark | undefined {
  if (month >= running || kindOf(month) !== 'month') return undefined
  if (month === shiftPeriod(running, -1)) {
    const deadline = plus(daysOf(month).to, { days: 10 })
    return deadline < now ? { label: `Overdue since ${formatDay(deadline, locale.value)}`, tone: 'danger' } : { label: `Due on ${formatDay(deadline, locale.value)}`, tone: 'warning' }
  }
  return { label: `Filed on ${formatDay(filed(month), locale.value)}`, closed: true }
}
const picker = ref<InstanceType<typeof PeriodPicker> | null>(null)
const month = ref(shiftPeriod(running, -1))
const vat = computed(() => sum(month.value) * 0.19)

// ---- a report ----
const period = ref<Period>(periodOf(plus(`${running}-01`, { months: -3 }), 'quarter'))
const comparison = ref<Comparison>('previous')
const against = computed(() => comparedPeriod(period.value, comparison.value, { min: first }))
/** The sum of a quarter that is not over is no answer to the one before: it says until when it counts. */
const unfinished = computed(() => daysOf(period.value).to > now)
/** Until when a sum counts whose period is not over. */
const soFar = (until: string): string => (until > now ? ` until ${long(now)}` : '')
/** The books begin in the middle of a quarter: it has what is in them, and says since when. */
const begins = computed(() => daysOf(period.value).from < daysOf(first).from)
const revenue = computed(() => sum(period.value) - (begins.value ? monthsOf(period.value.slice(0, 4)).filter((each) => each < first && each >= daysOf(period.value).from.slice(0, 7)).reduce((total, each) => total + taken(each), 0) : 0))
const long = (day: string): string => formatDay(day, locale.value, { day: 'numeric', month: 'long' })

// ---- a year that begins in April ----
const season = ref<Period>(periodOf(now, 'year', 4))
const advance = ref<Period>(periodOf(now, 'quarter'))
const lastYear = String(Number(now.slice(0, 4)) - 1)
const accounts = ref<Period>(lastYear)
/** The accountant has approved everything before last year. */
const approved = (year: Period): PeriodMark | undefined => (year < lastYear ? { label: 'Approved', closed: true } : undefined)

// Opened on load, so that one sees what is in it; not while somebody is typing already.
onMounted(() => setTimeout(() => matchMedia('(min-width: 48rem)').matches && document.activeElement === document.body && void picker.value?.open(), 300))
</script>

<template>
  <section class="preview">
    <h2>The VAT return, month by month</h2>
    <div class="return">
      <PeriodPicker ref="picker" v-model="month" label="Month of the return" :kinds="['month']" :marks="stateOf" :min="first" :max="running" />
      <Figure size="lg" :label="stateOf(month)?.closed ? stateOf(month)!.label : stateOf(month) ? `To pay, ${stateOf(month)!.label.toLowerCase()}` : 'So far this month'" :value="vat" :format="money" :note="`${formatPercent(0.19, locale)} of ${money(sum(month))} in sales`" still />
    </div>
  </section>
  <section>
    <h2>A report, compared with the period before or a year earlier</h2>
    <PeriodPicker v-model="period" v-model:comparison="comparison" :min="first" :max="running" />
    <Figure class="under" :label="unfinished ? `Revenue until ${long(now)}` : begins ? `Revenue since the books began on ${long(daysOf(first).from)}` : 'Revenue'" :value="revenue" :format="money" :compare="against ? { value: sum(against), label: `in ${unfinished ? 'all of ' : ''}${labelOf(against, t, locale)}` } : undefined" :note="against || comparison === 'none' ? undefined : `Nothing to compare with: the books begin in ${labelOf(first, t, locale)}`" relative better="more" still />
  </section>
  <section>
    <h2>A year of the books that begins in April</h2>
    <PeriodPicker v-model="season" :year-starts="4" :max="running" />
    <p class="under">{{ formatDay(daysOf(season, 4).from, locale) }} to {{ formatDay(daysOf(season, 4).to, locale) }}: {{ money(sum(season, 4)) }}{{ soFar(daysOf(season, 4).to) }}</p>
  </section>
  <section>
    <h2>Quarters for the advance tax, years for the annual accounts</h2>
    <div class="head">
      <PeriodPicker v-model="advance" label="Quarter of the advance tax" :kinds="['quarter']" :max="running" />
      <PeriodPicker v-model="accounts" label="Year of the accounts" :kinds="['year']" :max="now.slice(0, 4)" :marks="approved" />
    </div>
    <p class="under">{{ labelOf(advance, t, locale) }}: {{ money(sum(advance)) }}{{ soFar(daysOf(advance).to) }}. {{ accounts }}: {{ money(sum(accounts)) }}{{ soFar(daysOf(accounts).to) }}{{ approved(accounts) ? ', approved' : ', not approved yet' }}.</p>
  </section>
</template>

<style scoped>
.head, .return { display: flex; flex-wrap: wrap; gap: var(--ui-space-3) var(--ui-space-6); }
/* On the part and not by its place in the section: an example is cut out without that. */
.under { margin-block-start: var(--ui-space-4); }
@media (min-width: 48rem) {
  /* The figure stands beside what the picker opens. */
  .return { display: grid; grid-template-columns: 26rem auto; align-items: start; min-height: 22rem; }
}
</style>
