<script setup lang="ts">
// FigureDashboard recipe (D126): one headline figure with its year, then two plain columns. No
// cards: rules and space do the grouping. For a product with one number that matters most.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLiveList } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import BarList from '../../ui/BarList/BarList.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import TrendChart from '../../ui/TrendChart/TrendChart.vue'
import { monthly } from '../../ui/TrendChart/trend'
import { formatAge, formatCurrency, formatDateTime } from '../../ui/format'
import { messages } from './messages'

const { t, locale } = useI18n({ useScope: 'global', messages })

// ponytail: sums one page (at most 100 orders) in the browser; a project serves the months as their own read.
const paid = useLiveList(live.orders, {
  filter: { where: { and: [{ field: 'status', op: 'in', value: ['paid', 'shipped'] }, { field: 'currency', op: 'eq', value: 'EUR' }] } },
  limit: 100,
  mode: 'cursor',
})
const largest = useLiveList(live.customers, { sort: ['-revenue'], limit: 6 })
const waiting = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, limit: 6, mode: 'cursor' })

// Whole months before the newest order's month, so a month that has just begun never looks like a fall.
const months = computed(() => {
  const newest = paid.items.value.reduce((latest, order) => (order.createdAt > latest ? order.createdAt : latest), '')
  return newest === '' ? [] : monthly(paid.items.value, order => order.createdAt, order => order.total, new Date(newest), 12, paid.hasMore.value)
})
const month = (date: Date): string => formatDateTime(date, locale.value, { month: 'short', year: 'numeric' })
const money = (value: number): string => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
const points = computed(() => months.value.map(bucket => ({ label: month(bucket.start), value: bucket.value })))
const total = computed(() => months.value.reduce((sum, bucket) => sum + bucket.value, 0))
const best = computed(() => months.value.reduce<(typeof months.value)[number] | undefined>((top, bucket) => (top === undefined || bucket.value > top.value ? bucket : top), undefined))

const reads = [paid, largest, waiting]
const failed = computed(() => reads.some(read => read.error.value !== undefined))
const stale = computed(() => reads.some(read => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined) read.retry()
}
</script>

<template>
  <Page data-page="home.dashboard">
    <PageHeader :title="t('home.figure.title')" :subtitle="points.length > 0 ? t('home.figure.subtitle', { from: points[0]!.label, to: points[points.length - 1]!.label }) : undefined">
      <template v-if="stale" #actions><Badge variant="warning" dot>{{ t('ui.stale') }}</Badge></template>
    </PageHeader>
    <Banner v-if="failed" variant="danger">
      {{ t('home.figure.failed') }}
      <template #action><Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>

    <section class="figure" :aria-label="t('home.figure.months')">
      <Skeleton v-if="paid.loading.value" shape="rect" height="20rem" width="100%" />
      <template v-else-if="best && total > 0">
        <p class="figure__value ui-display">{{ money(total) }}</p>
        <p class="figure__note">{{ t('home.figure.note', { month: month(best.start), value: money(best.value) }) }}</p>
        <TrendChart :label="t('home.figure.months')" :points="points" :format="money" />
      </template>
      <EmptyState v-else :title="t('home.figure.empty')" icon="list" />
    </section>

    <div class="columns">
      <section class="column">
        <h2>{{ t('home.figure.largest') }}</h2>
        <Skeleton v-if="largest.loading.value" :lines="6" />
        <BarList v-else :label="t('home.figure.largest')" :items="largest.items.value.map(customer => ({ label: customer.name, value: customer.revenue, to: `/customers/${customer.id}` }))" :format="money" />
      </section>
      <section class="column">
        <h2>{{ t('home.figure.waiting') }}</h2>
        <Skeleton v-if="waiting.loading.value" :lines="6" />
        <EmptyState v-else-if="waiting.items.value.length === 0" :title="t('home.figure.noneWaiting')" icon="check-circle" />
        <ul v-else class="orders">
          <li v-for="order in waiting.items.value" :key="order.id">
            <RouterLink :to="`/orders/${order.id}`">{{ order.number }}</RouterLink>
            <span class="orders__age">{{ formatAge(order.createdAt, locale) }}</span>
            <span class="orders__total">{{ formatCurrency(order.total, locale, order.currency) }}</span>
          </li>
        </ul>
      </section>
    </div>
  </Page>
</template>

<style scoped>
.figure__value { font-size: clamp(var(--ui-text-2xl), 9cqi, var(--ui-text-3xl)); line-height: 1; }
.figure { container-type: inline-size; }
.figure__note { max-width: var(--ui-measure); margin: var(--ui-space-3) 0 var(--ui-space-6); color: var(--ui-muted); }
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: var(--ui-space-8) var(--ui-space-12); }
.column { padding-top: var(--ui-space-4); border-top: 2px solid var(--ui-ink); }
.column h2 { margin-bottom: var(--ui-space-4); font-size: var(--ui-text-lg); }
.orders { margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.orders li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-control-h); border-bottom: 1px solid var(--ui-divider); }
.orders a { display: inline-flex; align-items: center; min-height: inherit; }
.orders__age { color: var(--ui-muted); }
.orders__total { font-weight: var(--ui-weight-medium); }
</style>
