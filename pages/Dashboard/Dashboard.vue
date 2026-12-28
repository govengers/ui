<script setup lang="ts">
// Dashboard recipe (D8, showing-live-data): a greeting, four live tiles, the orders per day,
// the newest orders, the running jobs and a billing card that shows the forbidden state. The page reads, the blocks
// show. One failure and one Retry for every subscription; forbidden is a state, not a failure.
import { computed, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, type NetworkError } from '@/api/runtime'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { live, type OrderStatus } from '@/api/api'
import { live, type OrderStatus } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Chart from '../../ui/Chart/Chart.vue'
import type { ChartSeries } from '../../ui/Chart/chart'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Sparkline from '../../ui/Sparkline/Sparkline.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import JobProgress from '../../ui/blocks/JobProgress/JobProgress.vue'
import StatusTile from '../../ui/StatusTile/StatusTile.vue'
import { formatAge, formatCurrency, formatDate, formatDateTime, formatNumber } from '../../ui/format'
import { messages } from './messages'

const { t, locale } = useI18n({ useScope: 'global', messages })

const me = useLive(live.me)
const hour = new Date().getHours()
// The greeting waits for the name; without one (the read failed) the page is called what it is.
const greeting = computed(() => {
  const name = me.data.value?.name.split(' ')[0]
  if (name === undefined) return t('home.dashboard.title')
  return t(hour < 12 ? 'home.dashboard.morning' : hour < 18 ? 'home.dashboard.afternoon' : 'home.dashboard.evening', { name })
})
const today = computed(() => formatDateTime(new Date(), locale.value, { dateStyle: 'full' }))

// A count is the total of a one-row page (StatusTile card). Orders page by cursor (D38).
const customers = useLiveList(live.customers, { filter: { where: { field: 'status', op: 'eq', value: 'active' } }, limit: 1 })
const waiting = useLive(live.ordersWaiting)
const jobs = useLiveList(live.jobs, { filter: { where: { field: 'status', op: 'in', value: ['queued', 'running'] } }, limit: 10 })
// The server aggregates: a sum over the rows of a list page is wrong from the first order it leaves out (D117).
const perDay = useLive(live.ordersPerDay)
const days = computed(() => perDay.data.value ?? [])
const euro = (value: number) => formatCurrency(value, locale.value, 'EUR')
const revenue = computed(() => days.value.reduce((sum, day) => sum + day.revenue, 0))
const categories = computed(() => days.value.map(({ day }) => ({ key: day, label: formatDate(day, locale.value), short: formatDateTime(day, locale.value, { day: 'numeric', month: 'short' }) })))
const orders = computed<ChartSeries[]>(() => [{ key: 'orders', label: t('home.dashboard.orders.series'), values: days.value.map(day => day.orders) }])
const recent = useLiveList(live.orders, { limit: 5, mode: 'cursor' })
const billing = useLive(live.billing)

// One failure and one Retry for the whole screen; billing's forbidden is its card's state.
const forbidden = (error: ApiError | NetworkError | undefined) => error instanceof ApiError && error.code === 'forbidden'
const reads = [me, customers, waiting, jobs, perDay, recent, billing]
const failed = computed(() => reads.some(read => read.error.value !== undefined && !forbidden(read.error.value)))
const stale = computed(() => reads.some(read => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined && !forbidden(read.error.value)) read.retry()
}

/** In place of a number that could not be read; Retry is in the Banner, once for all. */
const unread = (read: { error: Readonly<Ref<unknown>> }) => (read.error.value === undefined ? undefined : t('ui.emptyFailed'))

const columns = computed<TableColumn[]>(() => [
  { key: 'number', label: t('home.dashboard.recent.number') },
  { key: 'status', label: t('home.dashboard.recent.status') },
  { key: 'total', label: t('home.dashboard.recent.total'), align: 'end' },
  { key: 'createdAt', label: t('home.dashboard.recent.createdAt'), hideOnPhone: true },
])
const statusLabel = computed<Record<OrderStatus, string>>(() => ({
  draft: t('home.dashboard.status.draft'), open: t('home.dashboard.status.open'), paid: t('home.dashboard.status.paid'),
  shipped: t('home.dashboard.status.shipped'), cancelled: t('home.dashboard.status.cancelled'),
}))
/** What is still to do, and what fell through; the others stay plain. */
const statusVariant: Partial<Record<OrderStatus, 'info' | 'danger'>> = { open: 'info', cancelled: 'danger' }
</script>

<template>
  <Page data-page="home.dashboard">
    <PageHeader :title="greeting" :subtitle="today" :loading="me.loading.value">
      <template v-if="stale" #actions><Badge variant="warning" dot>{{ t('ui.stale') }}</Badge></template>
    </PageHeader>

    <Banner v-if="failed" variant="danger">
      {{ t('home.dashboard.failed') }}
      <template #action><Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>

    <div class="dashboard__tiles">
      <StatusTile :label="t('home.dashboard.tiles.customers')" :value="customers.total.value ?? null" :loading="customers.loading.value" :missing="unread(customers)" :to="{ path: '/customers', query: { tab: 'active' } }" />
      <StatusTile
        :label="t('home.dashboard.tiles.openOrders')" :value="waiting.data.value?.orders ?? null" :loading="waiting.loading.value" :missing="unread(waiting)"
        :note="waiting.data.value && t('home.dashboard.tiles.late', { count: waiting.data.value.late }, waiting.data.value.late)" :to="{ path: '/orders', query: { tab: 'open' } }"
      />
      <StatusTile :label="t('home.dashboard.tiles.jobs')" :value="jobs.total.value ?? null" :loading="jobs.loading.value" :missing="unread(jobs)" />
      <StatusTile
        :label="t('home.dashboard.tiles.revenue')" :value="perDay.data.value ? revenue : null" :format="euro" :note="t('home.dashboard.tiles.revenueNote')"
        :loading="perDay.loading.value" :missing="unread(perDay)"
      >
        <Sparkline
          v-if="!perDay.error.value" type="bar" :values="days.map(day => day.revenue)" :ends="[categories[0]?.short ?? '', categories.at(-1)?.short ?? '']" :loading="perDay.loading.value"
          :label="t('home.dashboard.tiles.revenueCourse', { value: euro(days.at(-1)?.revenue ?? 0) })"
        />
      </StatusTile>
    </div>

    <Card v-if="!perDay.error.value" :title="t('home.dashboard.orders.title')" as="section">
      <Chart
        :label="t('home.dashboard.orders.title')" type="bar" whole :categories="categories" :series="orders"
        :format="value => formatNumber(value, locale)" :loading="perDay.loading.value"
      />
    </Card>

    <Card :title="t('home.dashboard.recent.title')" as="section">
      <template #actions><Button variant="ghost" size="sm" to="/orders">{{ t('home.dashboard.recent.all') }}</Button></template>
      <Table :columns="columns" :rows="recent.items.value" row-key="id" :loading="recent.loading.value" :error="unread(recent)" :caption="t('home.dashboard.recent.caption')">
        <template #cell-status="{ row }">
          <Badge :variant="statusVariant[row.status]" :plain="!statusVariant[row.status]">{{ statusLabel[row.status] }}</Badge>
        </template>
        <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
        <template #cell-createdAt="{ row }">{{ formatAge(row.createdAt, locale) }}</template>
        <template #empty><EmptyState :title="t('home.dashboard.recent.empty')" icon="list" /></template>
      </Table>
    </Card>

    <div class="dashboard__cards">
      <Card :title="t('home.dashboard.jobs.title')" as="section">
        <Skeleton v-if="jobs.loading.value" :lines="2" />
        <div v-else-if="jobs.items.value.length > 0" class="dashboard__stack">
          <JobProgress v-for="job in jobs.items.value" :key="job.id" :job="job" variant="inline" />
        </div>
        <p v-else-if="unread(jobs)" class="dashboard__unread">{{ unread(jobs) }}</p>
        <EmptyState v-else :title="t('home.dashboard.jobs.empty')" icon="circle-check" />
      </Card>
      <Card :title="t('home.dashboard.billing.title')" as="section">
        <Banner v-if="forbidden(billing.error.value)" variant="info">{{ t('home.dashboard.billing.forbidden') }}</Banner>
        <Skeleton v-else-if="billing.loading.value" :lines="2" />
        <p v-else-if="billing.data.value">{{ t('home.dashboard.billing.plan', { plan: billing.data.value.plan, seats: billing.data.value.seats }) }}</p>
        <p v-else class="dashboard__unread">{{ unread(billing) }}</p>
      </Card>
    </div>

  </Page>
</template>

<style scoped>
.dashboard__tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(9rem, 100%), 1fr)); gap: var(--ui-space-4); }
/* A column never wider than the page: on a narrow phone one column takes what is there. */
.dashboard__cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: var(--ui-space-4); align-items: start; }
.dashboard__stack { display: grid; gap: var(--ui-space-3); }
.dashboard__unread { font-size: var(--ui-text-sm); color: var(--ui-muted); }
</style>
