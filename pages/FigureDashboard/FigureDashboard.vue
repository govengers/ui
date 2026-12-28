<script setup lang="ts">
// FigureDashboard recipe (D126): one headline figure with its year, then two plain columns. No
// cards: rules and space do the grouping. For a product with one number that matters most.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import BarList from '../../ui/BarList/BarList.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Chart from '../../ui/Chart/Chart.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import { formatAge, formatCurrency, formatDateTime } from '../../ui/format'
import { messages } from './messages'

const { t, locale } = useI18n({ useScope: 'global', messages })

// The server adds up (D117): the twelve whole months before this one, then this one so far.
const perMonth = useLive(live.ordersPerMonth)
const largest = useLiveList(live.customers, { sort: ['-revenue'], limit: 6 })
const waiting = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, limit: 6, mode: 'cursor' })

// Whole months only, so a month that has just begun never looks like a fall.
const months = computed(() => (perMonth.data.value ?? []).slice(0, -1).map(({ month: key, revenue }) => ({ start: new Date(`${key}-01T00:00`), value: revenue })))
const month = (date: Date): string => formatDateTime(date, locale.value, { month: 'short', year: 'numeric' })
const money = (value: number): string => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })
const short = (value: number): string => formatCurrency(value, locale.value, 'EUR', { notation: 'compact', maximumFractionDigits: 1 })
const categories = computed(() => months.value.map(({ start }) => ({ key: month(start), label: formatDateTime(start, locale.value, { month: 'long', year: 'numeric' }), short: formatDateTime(start, locale.value, { month: 'short' }) })))
const total = computed(() => months.value.reduce((sum, bucket) => sum + bucket.value, 0))
const best = computed(() => months.value.reduce<(typeof months.value)[number] | undefined>((top, bucket) => (top === undefined || bucket.value > top.value ? bucket : top), undefined))

const reads = [perMonth, largest, waiting]
const failed = computed(() => reads.some(read => read.error.value !== undefined))
const stale = computed(() => reads.some(read => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined) read.retry()
}
</script>

<template>
  <Page data-page="home.dashboard">
    <PageHeader :title="t('home.figure.title')" :subtitle="months.length > 0 ? t('home.figure.subtitle', { from: month(months[0]!.start), to: month(months.at(-1)!.start) }) : undefined">
      <template v-if="stale" #actions><Badge variant="warning" dot>{{ t('ui.stale') }}</Badge></template>
    </PageHeader>
    <Banner v-if="failed" variant="danger">
      {{ t('home.figure.failed') }}
      <template #action><Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>

    <section :aria-label="t('home.figure.months')">
      <Chart
        :label="t('home.figure.months')" type="area" size="figure" :by="t('home.figure.month')" :loading="perMonth.loading.value" :categories="categories"
        :series="total > 0 ? [{ key: 'revenue', label: t('home.figure.title'), values: months.map(({ value }) => value) }] : []" :format="money" :tick-format="short"
        :rest="best && { value: money(total), label: t('home.figure.note', { month: month(best.start), value: money(best.value) }) }"
      >
        <template #empty>{{ t('home.figure.empty') }}</template>
      </Chart>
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
        <EmptyState v-else-if="waiting.items.value.length === 0" :title="t('home.figure.noneWaiting')" icon="circle-check" />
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
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: var(--ui-space-8) var(--ui-space-12); }
.column { padding-top: var(--ui-space-4); border-top: 2px solid var(--ui-ink); }
.column h2 { margin-bottom: var(--ui-space-4); font-size: var(--ui-text-lg); }
.orders { margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.orders li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-control-h); border-bottom: 1px solid var(--ui-divider); }
.orders a { display: inline-flex; align-items: center; min-height: inherit; }
.orders__age { color: var(--ui-muted); }
.orders__total { font-weight: var(--ui-weight-medium); }
</style>
