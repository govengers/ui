<script setup lang="ts">
// One figure per month, the result or what an account costs: what the period came to, how far that is
// from the month before, and every month of the year beside it, where a bar chooses its month.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { daysOf, kindOf } from '../../../../../../ui/blocks/PeriodPicker/period'
import Chart from '../../../../../../ui/Chart/Chart.vue'
import Figure from '../../../../../../ui/Figure/Figure.vue'
import { firstMonth, runningMonth } from '../../parts/period'
import { useWords } from '../../parts/words'
import { addMonths, monthOf } from '../../rules/money'
import { monthsOf } from '../../rules/result'

const props = defineProps<{
  /** The month on the page; a quarter or a year is a figure that is held against nothing. */
  period: string
  /** What the figure is: "Result in November". */
  label: string
  value: number
  /** What a month came to, in cents. */
  of: (month: string) => number
  /** What the bars are, for the ear and for the table behind them. */
  chart: string
  /** The figure alone, where the bars would push what stands below off the screen. */
  plain?: boolean
  loading: boolean
}>()
const emit = defineEmits<{ month: [to: string] }>()
defineSlots<{ /** What explains the figure, under it. */ default?: () => unknown }>()
const { t } = useI18n()
const { money, euros, month: nameOf, monthYear, monthShort } = useWords()

const single = computed(() => kindOf(props.period) === 'month')
const running = computed(() => props.period === runningMonth())
const before = computed(() => addMonths(props.period, -1))
/** A month that is still running is held against nothing. */
const compare = computed(() => (!single.value || running.value || before.value < firstMonth() ? undefined : { value: props.of(before.value), label: t('accounting.reports.than', { month: nameOf(before.value) }) }))

/** Those that have ended, and the running one only while it is in the figure: half a month beside whole ones says something wrong. */
const months = computed(() => monthsOf(props.period.slice(0, 4), runningMonth()).filter((month) => month >= firstMonth() && (month < runningMonth() || month <= monthOf(daysOf(props.period).to))))
const categories = computed(() => months.value.map((month) => ({ key: month, label: month === runningMonth() ? t('accounting.reports.soFar', { month: monthYear(month) }) : monthYear(month), short: monthShort(month) })))
const series = computed(() => [{ key: 'months', label: t('accounting.reports.amount'), values: props.loading ? [] : months.value.map(props.of) }])
/** Over a bar whole euros are enough; to the cent it stands in the table. */
const rounded = (value: number): string => euros(Math.round(value / 100) * 100)
</script>

<template>
  <section class="months" :aria-label="chart">
    <div class="beside">
      <div class="left">
        <Figure :key="period" size="lg" :label="label" :value="value" :format="money" :compare="compare" :loading="loading" />
        <slot v-if="!loading" />
      </div>
      <Chart
        v-if="!plain" class="bars" type="bar" size="sm" values :label="chart" :by="t('accounting.reports.month')" :categories="categories" :series="series" :format="money" :tick-format="rounded"
        :picked="single ? period : null" :loading="loading" @update:picked="$event && emit('month', $event)"
      />
    </div>
  </section>
</template>

<style scoped>
.months { container-type: inline-size; }
.beside { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6) var(--ui-space-10); align-items: start; }
.left { display: grid; gap: var(--ui-space-2); min-width: 0; }
.bars { min-width: 0; }
/* The figure has the room of its sentence, the bars all the rest: eleven amounts beside each other need it. */
@container (min-width: 50rem) { .beside { grid-template-columns: clamp(18rem, 34cqi, 22rem) minmax(0, 1fr); } }
</style>
