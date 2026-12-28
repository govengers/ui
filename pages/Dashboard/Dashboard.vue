<script setup lang="ts">
// Dashboard recipe (D8, showing-live-data): the sheet of the day. What was ordered, with one figure that
// leads and a bar for each week; what waits for somebody, each line a link to the rows it counts; the
// newest orders; and what ran in the background. The page reads and leads on, it changes nothing itself.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { calls, live, type OrderStatus, type SalesWeek } from '@/api/api'
import { calls, live, type OrderStatus, type SalesWeek } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Chart from '../../ui/Chart/Chart.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Figure from '../../ui/Figure/Figure.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import JobProgress from '../../ui/blocks/JobProgress/JobProgress.vue'
import { textIn, useAddress } from '../../ui/address'
import { formatDay, formatDays } from '../../ui/dates'
import { useFailure } from '../../ui/failure'
import { formatAge, formatCurrency, formatDateTime } from '../../ui/format'
import { useNow } from '../../ui/now'
import WaitingList, { type Waiting } from './WaitingList.vue'
import { messages } from './messages'

const { t, locale } = useI18n({ useScope: 'global', messages })
const now = useNow()
const euro = (value: number): string => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

// The server adds up (D117): a sum over the rows of a list page is wrong from the first order it leaves out.
const sales = useLive(live.sales)
const steps = useLive(live['orders.distinct'], () => ({ field: 'status' as const }))
const unpaid = useLive(live.ordersWaiting)
// A count is the total of a page of one row.
const onHold = useLiveList(live.customers, { filter: { where: { field: 'status', op: 'eq', value: 'onHold' } }, limit: 1 })
const recent = useLiveList(live.orders, { limit: 6, mode: 'cursor' })
// The ended ones too, or a job would vanish in the moment it is done.
const jobs = useLiveList(live.jobs, { filter: { where: { or: [{ field: 'status', op: 'in', value: ['queued', 'running'] }, { field: 'finishedAt', op: 'gte', value: { relative: '-36h' } }] } }, limit: 5 })

const reads = [sales, steps, unpaid, onHold, recent, jobs]
const { failure, trying } = useFailure(...reads)
/** Nothing came at all: one notice for the page, instead of the same sentence in every card. */
const down = computed(() => (trying.value || [sales, steps, unpaid, recent].every(read => read.error.value)) && [sales, steps, unpaid].every(read => !read.data.value) && recent.items.value.length === 0)
const stale = computed(() => reads.some(read => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined) read.retry()
}
const countOf = (status: OrderStatus): number => steps.data.value?.find(entry => entry.value === status)?.count ?? 0
/** Before the first order there is nothing to add up. */
const fresh = computed(() => steps.data.value?.length === 0 && !steps.error.value)

// ---- what was ordered: a press on a bar chooses its week, the last one to begin with. It stands in the
// address by a day of it: there after a look at its orders, and still found when the weeks have moved on ----
const { query, write } = useAddress()
const weeks = computed(() => sales.data.value?.weeks ?? [])
const week = computed(() => {
  const day = textIn(query.value, 'week')
  return (day && weeks.value.find(each => each.from <= day && day <= each.to)) || weeks.value.at(-1)
})
const choose = (from: string): void => write({ week: from === weeks.value.at(-1)?.from ? undefined : from })
const weekOf = (key: string): SalesWeek | undefined => weeks.value.find(each => each.from === key)
const days = (span: Pick<SalesWeek, 'from' | 'to'>): string => formatDays(span, locale.value, 'short')
/** The very orders that were counted: placed on these days and neither a draft nor cancelled. */
const ordersOf = (from: string, to: string) => ({ path: '/orders', query: { 'status.not': 'draft,cancelled', 't': `${from}..${to}` } })

// ---- what waits, the worst first; what is 0 is left out ----
const waiting = computed<Waiting[]>(() => {
  const late = unpaid.data.value
  return [
    {
      key: 'open', count: late?.orders ?? 0, text: t('home.dashboard.waiting.open', late?.orders ?? 0), to: { path: '/orders', query: { tab: 'open' } },
      ...(late && late.late > 0 ? { late: t('home.dashboard.waiting.late', { count: late.late, total: euro(late.lateTotal) }, late.late) } : {}),
    },
    { key: 'paid', count: countOf('paid'), text: t('home.dashboard.waiting.paid', countOf('paid')), to: { path: '/orders', query: { tab: 'paid' } } },
    { key: 'draft', count: countOf('draft'), text: t('home.dashboard.waiting.draft', countOf('draft')), to: { path: '/orders', query: { tab: 'draft' } } },
    { key: 'onHold', count: onHold.total.value ?? 0, text: t('home.dashboard.waiting.onHold', onHold.total.value ?? 0), to: { path: '/customers', query: { tab: 'onHold' } } },
  ].filter(entry => entry.count > 0)
})
const waitingReads = [steps, unpaid, onHold]

// ---- the newest orders ----
const columns = computed<TableColumn[]>(() => [
  { key: 'number', label: t('home.dashboard.recent.number'), figures: true, phone: 'detail' },
  { key: 'customerName', label: t('home.dashboard.recent.customer'), phone: 'title' },
  { key: 'createdAt', label: t('home.dashboard.recent.createdAt') },
  { key: 'status', label: t('home.dashboard.recent.status') },
  { key: 'total', label: t('home.dashboard.recent.total'), align: 'end' },
])
const kinds = ['export', 'import', 'report']
const jobName = (kind: string): string => (kinds.includes(kind) ? t(`home.dashboard.jobs.${kind}`) : kind)
</script>

<template>
  <Page data-page="home.dashboard">
    <!-- The day is the title: the navigation says already that this is the start page. -->
    <PageHeader :title="formatDateTime(now, locale, { weekday: 'long', day: 'numeric', month: 'long' })">
      <template v-if="stale" #actions><Badge variant="warning" dot>{{ t('ui.stale') }}</Badge></template>
    </PageHeader>

    <EmptyState v-if="down" kind="failed"><template #action><Button :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <Banner v-else-if="failure" variant="danger">
      {{ t('home.dashboard.failed') }}
      <template #action><Button size="sm" :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>

    <EmptyState v-if="fresh" kind="first-use" :title="t('home.dashboard.first.title')" :description="t('home.dashboard.first.text')">
      <template #action><Button variant="primary" to="/customers">{{ t('home.dashboard.first.action') }}</Button></template>
    </EmptyState>

    <template v-else-if="!down">
      <div class="dashboard__top">
        <Card :title="t('home.dashboard.sales.title')" as="section">
          <div class="dashboard__sales">
            <div class="dashboard__sum">
              <Figure
                size="lg" :label="t('home.dashboard.sales.period')" :value="sales.data.value?.total ?? null" :format="euro" :loading="sales.loading.value" :missing="sales.error.value && t('ui.emptyFailed')"
                :compare="sales.data.value?.before ? { value: sales.data.value.before, label: t('home.dashboard.sales.before') } : undefined" relative
              />
              <p v-if="sales.data.value && weeks.length > 0" class="dashboard__way"><RouterLink :to="ordersOf(weeks[0]!.from, weeks.at(-1)!.to)">{{ t('home.dashboard.sales.orders', sales.data.value.orders) }}</RouterLink></p>
              <p v-else-if="sales.loading.value" class="dashboard__way"><Skeleton width="5rem" /></p>
            </div>
            <div v-if="!sales.error.value" class="dashboard__weeks">
              <Chart
                type="bar" size="sm" :label="t('home.dashboard.sales.perWeek')" :by="t('home.dashboard.sales.week')" :loading="sales.loading.value" :format="euro"
                :picked="week?.from ?? null" :categories="weeks.map(each => ({ key: each.from, label: days(each), short: formatDay(each.from, locale, { day: 'numeric', month: 'short' }) }))"
                :series="[{ key: 'total', label: t('home.dashboard.sales.title'), values: weeks.map(each => each.total) }]" @update:picked="choose"
              >
                <!-- Beside the value it stands for, so it always is the week that is read. -->
                <template #reading="{ category }">
                  <RouterLink v-if="weekOf(category.key)?.orders" class="dashboard__rows" :to="ordersOf(category.key, weekOf(category.key)!.to)">{{ t('home.dashboard.sales.orders', weekOf(category.key)!.orders) }}{{ ' ' }}<span class="ui-visually-hidden">{{ t('home.dashboard.sales.ofWeek', { days: category.label }) }}</span></RouterLink>
                </template>
              </Chart>
            </div>
          </div>
        </Card>

        <Card :title="t('home.dashboard.waiting.title')" as="section">
          <WaitingList :items="waiting" :loading="waitingReads.some(read => read.loading.value)" :unread="waitingReads.some(read => read.error.value !== undefined) ? t('ui.emptyFailed') : undefined" />
        </Card>
      </div>

      <Card :title="t('home.dashboard.recent.title')" as="section" flush>
        <template #actions><Button variant="ghost" size="sm" to="/orders">{{ t('home.dashboard.recent.all') }}</Button></template>
        <Table
          :columns="columns" :rows="recent.items.value" row-key="id" :row-to="row => `/orders/${row.id}`" :caption="t('home.dashboard.recent.caption')"
          :loading="recent.loading.value" :loading-rows="6" :error="recent.error.value && t('ui.emptyFailed')"
        >
          <template #cell-createdAt="{ row }">{{ formatAge(row.createdAt, locale, now) }}</template>
          <template #cell-status="{ row }"><Badge v-if="row.late" variant="danger">{{ t('home.dashboard.status.late') }}</Badge><template v-else>{{ t(`home.dashboard.status.${row.status}`) }}</template></template>
          <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
        </Table>
      </Card>

      <Card v-if="jobs.items.value.length > 0" :title="t('home.dashboard.jobs.title')" as="section">
        <ul class="dashboard__jobs">
          <li v-for="job in jobs.items.value" :key="job.id"><JobProgress :job="job" :title="jobName(job.kind)" variant="inline" :cancel="calls.cancelJob" :retry="calls.retryJob" /></li>
        </ul>
      </Card>
    </template>
  </Page>
</template>

<style scoped>
/* What was ordered leads and has two thirds beside what waits; both have the whole width where a Card
   carries its title in a margin beside itself. */
.dashboard__top { display: grid; grid-template-columns: minmax(0, 1fr); gap: inherit; }
@media (min-width: 64rem) { .dashboard__top { grid-template-columns: minmax(0, 9fr) minmax(0, 5fr); gap: var(--ui-grid-gap); } }
@container style(--ui-card-title: beside) { .dashboard__top { grid-template-columns: minmax(0, 1fr); gap: inherit; } }

/* Figure and weeks side by side as long as the weeks keep 20rem, else below each other. */
.dashboard__sales { display: flex; flex-wrap: wrap; gap: var(--ui-space-5) var(--ui-space-10); }
.dashboard__sum { flex: 1 1 13rem; }
.dashboard__weeks { flex: 999 1 20rem; min-width: 0; }
.dashboard__way { margin-block-start: var(--ui-space-2); font-size: var(--ui-text-sm); }
/* A finger's height, out of the room around the line and not into it. */
@media (pointer: coarse) { :is(.dashboard__way > a, .dashboard__rows) { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }

/* A row holds a Button, so its words stand lower than the title beside it. */
.dashboard__jobs { display: grid; gap: var(--ui-space-2); margin: calc(-1 * var(--ui-space-3)) 0 0; padding: 0; list-style: none; }
</style>
