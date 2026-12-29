<script setup lang="ts">
// What was ordered: one figure for twelve weeks and a bar for each of them. A press on a bar chooses its week, the
// last one to begin with. It stands in the address by a day of it: there after a look at its orders, and still
// found when the weeks have moved on.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
// In a project: import type { Sales, SalesWeek } from '@/api/api'
import type { Sales, SalesWeek } from '@/fake/api'
import Card from '../../ui/Card/Card.vue'
import Chart from '../../ui/Chart/Chart.vue'
import Figure from '../../ui/Figure/Figure.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { textIn, useAddress } from '../../ui/address'
import { formatDay, formatDays } from '../../ui/dates'
import { formatCurrency } from '../../ui/format'

const props = defineProps<{
  sales: Sales | undefined
  loading: boolean
  failed: boolean
  euro: (value: number) => string
}>()
const { t, locale } = useI18n({ useScope: 'global' })

const { query, write } = useAddress()
const weeks = computed(() => props.sales?.weeks ?? [])
const week = computed(() => {
  const day = textIn(query.value, 'week')
  return (day && weeks.value.find(each => each.from <= day && day <= each.to)) || weeks.value.at(-1)
})
const choose = (from: string): void => write({ week: from === weeks.value.at(-1)?.from ? undefined : from })
const weekOf = (key: string): SalesWeek | undefined => weeks.value.find(each => each.from === key)
/** One adds up the weeks: they have their cents, the sum over them none. */
const cents = (value: number): string => formatCurrency(value, locale.value, 'EUR')
const days = (span: Pick<SalesWeek, 'from' | 'to'>): string => formatDays(span, locale.value, 'short')
/** The very orders that were counted: placed on these days and neither a draft nor cancelled. */
const ordersOf = (from: string, to: string) => ({ path: '/orders', query: { 'status.not': 'draft,cancelled', 't': `${from}..${to}` } })
</script>

<template>
  <Card :title="t('home.dashboard.sales.title')" as="section">
    <div class="placed">
      <div class="placed__sum">
        <Figure
          size="lg" :label="t('home.dashboard.sales.period')" :value="sales?.total ?? null" :format="euro" :loading="loading" :missing="failed ? t('ui.emptyFailed') : undefined"
          :compare="sales?.before ? { value: sales.before, label: t('home.dashboard.sales.before') } : undefined" relative
        />
        <p v-if="sales && weeks.length > 0" class="placed__way"><RouterLink :to="ordersOf(weeks[0]!.from, weeks.at(-1)!.to)">{{ t('home.dashboard.sales.orders', sales.orders) }}</RouterLink></p>
        <p v-else-if="loading" class="placed__way"><Skeleton width="5rem" /></p>
      </div>
      <div v-if="!failed" class="placed__weeks">
        <Chart
          type="bar" size="sm" :label="t('home.dashboard.sales.perWeek')" :by="t('home.dashboard.sales.week')" :loading="loading" :format="cents" :tick-format="euro"
          :picked="week?.from ?? null" :categories="weeks.map(each => ({ key: each.from, label: days(each), short: formatDay(each.from, locale, { day: 'numeric', month: 'short' }) }))"
          :series="[{ key: 'total', label: t('home.dashboard.sales.title'), values: weeks.map(each => each.total) }]" @update:picked="choose"
        >
          <!-- Beside the value it stands for, so it always is the week that is read. -->
          <template #reading="{ category }">
            <RouterLink v-if="weekOf(category.key)?.orders" class="placed__rows" :to="ordersOf(category.key, weekOf(category.key)!.to)">{{ t('home.dashboard.sales.orders', weekOf(category.key)!.orders) }}{{ ' ' }}<span class="ui-visually-hidden">{{ t('home.dashboard.sales.ofWeek', { days: category.label }) }}</span></RouterLink>
          </template>
        </Chart>
      </div>
    </div>
  </Card>
</template>

<style scoped>
/* Figure and weeks side by side as long as the weeks keep 20rem, else below each other. */
.placed { display: flex; flex-wrap: wrap; gap: var(--ui-space-5) var(--ui-space-10); }
.placed__sum { flex: 1 1 13rem; }
.placed__weeks { flex: 999 1 20rem; min-width: 0; }
.placed__way { margin-block-start: var(--ui-space-2); font-size: var(--ui-text-sm); }
/* A finger's height, out of the room around the line and not into it. */
@media (pointer: coarse) { :is(.placed__way > a, .placed__rows) { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
</style>
