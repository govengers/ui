<script setup lang="ts">
// CustomerFigures: the two numbers one wants to know before one calls: what they owe, and what they are
// worth. Beside them the months, so that one sees whether they still order.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import Card from '../../ui/Card/Card.vue'
import Chart from '../../ui/Chart/Chart.vue'
import Figure from '../../ui/Figure/Figure.vue'
import { formatCurrency, formatDateTime, formatNumber } from '../../ui/format'
import { errorText } from '../../ui/submit'

const props = defineProps<{ id: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const { data, error, loading, retry } = useLive(live.customerFigures, () => ({ id: props.id }))

const money = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
/** To the cent, where there are any: this one is compared with the orders under it. */
const exact = (value: number) => (Number.isInteger(value) ? money(value) : formatCurrency(value, locale.value, 'EUR'))
const short = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 1, notation: 'compact' })
const owed = computed(() => {
  const { waitingOrders: n = 0, lateDays = 0 } = data.value ?? {}
  const days = formatNumber(lateDays, locale.value, { style: 'unit', unit: 'day', unitDisplay: 'long' })
  return n === 0 ? t('customers.detail.figures.noneWaiting') : t(`customers.detail.figures.${lateDays > 0 ? 'late' : 'waitingOrders'}`, { n, days }, n)
})
const earned = computed(() => (data.value?.revenue ? t('customers.detail.figures.recent', { amount: money(data.value.recent) }) : t('customers.detail.figures.none')))

const months = computed(() => data.value?.months ?? [])
const day = (month: string, style: 'short' | 'long') => formatDateTime(`${month}-01T12:00`, locale.value, style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short' })
const categories = computed(() => months.value.map(({ month }) => ({ key: month, label: day(month, 'long'), short: day(month, 'short') })))
/** The month that has just begun would pull it down. */
const average = computed(() => months.value.slice(0, -1).reduce((sum, { revenue }) => sum + revenue, 0) / Math.max(1, months.value.length - 1))
</script>

<template>
  <Card class="figures">
    <div class="row">
      <Figure :class="{ late: data && data.lateDays > 0 }" :label="t('customers.detail.figures.waiting')" :value="data?.waiting ?? null" :format="exact" :note="data && owed" :loading="loading" />
      <Figure :label="t('customers.detail.figures.revenue')" :value="data?.revenue ?? null" :format="money" :note="data && earned" :loading="loading" />
      <!-- Nothing earned yet is said by the figure: there are no months to draw. -->
      <Chart v-if="loading || error || months.some(({ revenue }) => revenue > 0)" class="months" type="bar" size="sm" height="5rem" :label="t('customers.detail.figures.chart')" :by="t('customers.detail.figures.month')" :categories="categories" :series="[{ key: 'revenue', label: t('customers.detail.figures.revenue'), values: months.map(month => month.revenue) }]" :highlight="months.at(-1)?.month"
        :format="money" :tick-format="short" :rest="{ label: t('customers.detail.figures.average'), value: money(average) }" :loading="loading" :error="error && errorText(error, t)" @retry="retry" />
    </div>
  </Card>
</template>

<style scoped>
.figures { container-type: inline-size; }
/* Half of a phone each: an amount that is longer than that gets smaller, not the card wider. Its line stays as high, for what
   is said under the two stands on one line. */
.row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-5) var(--ui-space-6); align-items: start; }
.row > .ui-figure { container-type: inline-size; }
.row :deep(.ui-figure__value) { line-height: calc(var(--_size) * var(--ui-leading-tight)); }
/* What is late is seen before it is read. */
.late :deep(.ui-figure__foot) { color: var(--ui-danger); }
.months { grid-column: 1 / -1; }
/* Letters of twice the size on a phone: an amount has the line to itself, or the edge cuts it. */
@container (max-width: 17rem) { .row { grid-template-columns: minmax(0, 1fr); } }
/* The first one stands where a look with a margin for its titles has that margin. */
@container (min-width: 44rem) { .row { grid-template-columns: 11.5rem minmax(0, 1fr) minmax(0, 1.4fr); } .row > .ui-figure { container-type: normal; } .months { grid-column: auto; } }
</style>
