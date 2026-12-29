<script setup lang="ts">
// How the month is going: the orders so far, and the twelve months before as a course.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import type { OrdersMonthSoFar } from '@/api/api'
import type { OrdersMonthSoFar } from '@/fake/api'
import Sparkline from '../../ui/Sparkline/Sparkline.vue'
import { formatDateTime, formatNumber } from '../../ui/format'
import type { Sentence } from './Says.vue'
import Tile from './Tile.vue'

const props = defineProps<{ /** Whole months and then the running one, oldest first. */ months: readonly OrdersMonthSoFar[] | undefined; loading: boolean; failed: boolean }>()
const { t, locale } = useI18n()

const nameOf = (month: string, style: Intl.DateTimeFormatOptions = { month: 'long' }): string => formatDateTime(`${month}-01T00:00`, locale.value, style)
const count = (value: number): string => formatNumber(value, locale.value)
const now = computed(() => props.months?.at(-1))
const sentence = computed<Sentence>(() => {
  // The list behind it takes in the whole month, so it counts the same orders.
  const to = { path: '/orders', query: { createdAt: 'thisMonth' } }
  if (!now.value) return { says: t('home.mosaic.month.list'), to }
  const before = props.months?.at(-2)
  const month = nameOf(now.value.month)
  return {
    says: t('home.mosaic.month.says', { count: count(now.value.orders) }, now.value.orders), joins: true,
    ...(now.value.orders > 0 ? { to } : {}),
    rest: before?.soFar ? t('home.mosaic.month.rest', { month, before: nameOf(before.month), count: count(before.soFar) }) : t('home.mosaic.month.restAlone', { month }),
  }
})
/** Twelve months without an order have no course to show. */
const course = computed(() => props.loading || (props.months ?? []).some(({ orders }) => orders > 0))
/** The last bar is a month that runs: without its word it looks like a fall. */
const ends = computed<[string, string]>(() => [props.months?.[0] ? nameOf(props.months[0].month, { month: 'short', year: 'numeric' }) : '', now.value ? t('home.mosaic.month.running', { month: nameOf(now.value.month, { month: 'short' }) }) : ''])
</script>

<template>
  <Tile small :sentence="sentence" :loading="loading" :failed="failed && !months">
    <Sparkline
      v-if="course" class="course" type="bar" :loading="loading" :ends="ends" :values="(months ?? []).map(({ orders }) => orders)"
      :label="t('home.mosaic.month.course', { count: count(now?.orders ?? 0), month: now ? nameOf(now.month) : '' })"
    />
  </Tile>
</template>

<style scoped>
/* Beside its sentence it is no wider than its words, and while it loads it has none. */
.course { align-self: stretch; min-width: 7rem; }
</style>
