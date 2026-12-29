<script setup lang="ts">
// CustomerFigures: the two numbers one wants to know before one calls: what they owe, which leads to the orders
// it is about, and what they are worth, with its course, so that one sees whether they still order.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Figure from '../../ui/Figure/Figure.vue'
import Sparkline from '../../ui/Sparkline/Sparkline.vue'
import { formatCurrency, formatDateTime, formatNumber } from '../../ui/format'
import { errorText } from '../../ui/submit'
import { useBeside } from './own'

/** `seen`: whose page stands on the screen; on the way to the next one it is the one before. */
const props = defineProps<{ id: string; seen: string }>()
const { t, locale } = useI18n({ useScope: 'global' })
const read = useLive(live.customerFigures, () => ({ id: props.id }))
const { data, error, loading } = useBeside(read, () => props.id, () => props.seen)
const { retry } = read

const money = (value: number) => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
/** To the cent, where there are any: both are compared with the orders under them. */
const exact = (value: number) => (Number.isInteger(value) ? money(value) : formatCurrency(value, locale.value, 'EUR'))
const owed = computed(() => {
  const { waitingOrders: n = 0, lateDays = 0 } = data.value ?? {}
  const days = formatNumber(lateDays, locale.value, { style: 'unit', unit: 'day', unitDisplay: 'long' })
  return n === 0 ? t('customers.detail.figures.noneWaiting') : t(`customers.detail.figures.${lateDays > 0 ? 'late' : 'waitingOrders'}`, { n, days }, n)
})
/** The one order it is about, or all that wait. */
const owing = computed(() => {
  const { waitingOrders = 0, longestWaiting } = data.value ?? {}
  if (waitingOrders === 1 && longestWaiting) return { name: 'orders.detail', params: { id: longestWaiting } }
  return waitingOrders > 0 ? { name: 'orders.list', query: { customerId: props.seen, tab: 'open' } } : undefined
})
const earned = computed(() => (data.value?.revenue ? t('customers.detail.figures.recent', { amount: money(data.value.recent) }) : t('customers.detail.figures.none')))

const months = computed(() => data.value?.months ?? [])
const day = (month: string, style: 'short' | 'long') => formatDateTime(`${month}-01T12:00`, locale.value, { month: style, year: 'numeric' })
/** The last bar is the month that runs: without its word it looks like a fall. */
const ends = computed(() => months.value.length > 0 ? [day(months.value[0]!.month, 'short'), t('customers.detail.figures.running', { month: formatDateTime(`${months.value.at(-1)!.month}-01T12:00`, locale.value, { month: 'short' }) })] as const : undefined)
/** What the eye sees in the bars, for whoever hears them. */
const course = computed(() => {
  if (months.value.length === 0) return ''
  const best = months.value.reduce((most, month) => (month.revenue > most.revenue ? month : most))
  const ordered = months.value.filter(({ revenue }) => revenue > 0).length
  return t('customers.detail.figures.course', { from: day(months.value[0]!.month, 'long'), to: day(months.value.at(-1)!.month, 'long'), n: ordered, of: months.value.length, best: day(best.month, 'long'), amount: money(best.revenue) })
})
</script>

<template>
  <Card class="figures">
    <div v-if="data || !error" class="row">
      <Figure :label="t('customers.detail.figures.waiting')" :value="data?.waiting ?? null" :format="exact" :note="data && owed" :note-tone="data?.lateDays ? 'danger' : undefined" :loading="loading">
        <template v-if="owing" #note><RouterLink class="owing" :to="owing">{{ owed }}</RouterLink></template>
      </Figure>
      <Figure size="sm" :label="t('customers.detail.figures.revenue')" :value="data?.revenue ?? null" :format="exact" :note="data && earned" :loading="loading" />
      <!-- Nothing earned yet is said by the figure: there are no months to draw. -->
      <Sparkline v-if="loading || months.some(({ revenue }) => revenue > 0)" class="months" type="bar" :values="months.map(({ revenue }) => revenue)" :label="course" :ends="ends" :loading="loading" />
    </div>
    <p v-if="error" class="failed" role="alert">{{ errorText(error, t) }} <Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></p>
  </Card>
</template>

<style scoped>
.figures { container-type: inline-size; }
/* Half of a phone each: an amount that is longer than that gets smaller, not the card wider. Its line stays as high, for what
   is said under the two stands on one line. */
.row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-4) var(--ui-space-6); }
.row > .ui-figure { container-type: inline-size; }
.row :deep(.ui-figure__value) { line-height: calc(var(--_size) * var(--ui-leading-tight)); }
.owing { color: var(--ui-link-name); text-decoration-color: color-mix(in srgb, currentColor 40%, transparent); }
/* Late is red before it is a link. */
[data-tone="danger"] > .owing { color: inherit; }
@media (hover: hover) { .owing:hover { text-decoration-color: currentColor; } }
/* A finger gets the whole figure. */
@media (pointer: coarse) { .owing::after { content: ""; position: absolute; inset: 0; } }
.months { grid-column: 1 / -1; min-height: 3.5rem; }
.failed { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); }
.row + .failed { margin-block-start: var(--ui-space-4); }
/* Letters of twice the size on a phone: an amount has the line to itself, or the edge cuts it. */
@container (max-width: 17rem) { .row { grid-template-columns: minmax(0, 1fr); } }
/* The course stands beside the number it is of, as high as that. */
@container (min-width: 34rem) { .row { grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(0, 0.8fr); } .months { grid-column: auto; min-height: 0; } }
/* The first one stands where a look with a margin for its titles has that margin. */
@container (min-width: 44rem) { .row { grid-template-columns: 11.5rem minmax(0, 1fr) minmax(0, 1.4fr); } .row > .ui-figure { container-type: normal; } }
</style>
