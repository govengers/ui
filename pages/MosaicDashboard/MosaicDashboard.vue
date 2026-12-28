<script setup lang="ts">
// MosaicDashboard recipe (D126): tiles of different size and kind on one grid, the most important
// one large and in the chrome colours. For a product whose day is made of several unlike figures.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveList } from '@/api/vue'
// In a project: import { live } from '@/api/api'
import { live } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import BarList from '../../ui/BarList/BarList.vue'
import BrandPanel from '../../ui/BrandPanel/BrandPanel.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Chart from '../../ui/Chart/Chart.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import ProgressRing from '../../ui/ProgressRing/ProgressRing.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import JobProgress from '../../ui/blocks/JobProgress/JobProgress.vue'
import StatusTile from '../../ui/StatusTile/StatusTile.vue'
import { formatDateTime, formatCurrency, formatNumber } from '../../ui/format'
import { messages } from './messages'

const { t, locale } = useI18n({ useScope: 'global', messages })

// The server adds up (D117): the twelve whole months before this one, then this one so far.
const orders = useLive(live.ordersPerMonth)
const all = useLiveList(live.customers, { limit: 1 })
const active = useLiveList(live.customers, { filter: { where: { field: 'status', op: 'eq', value: 'active' } }, limit: 1 })
const open = useLiveList(live.orders, { filter: { where: { field: 'status', op: 'eq', value: 'open' } }, limit: 1, mode: 'cursor' })
const largest = useLiveList(live.customers, { sort: ['-revenue'], limit: 5 })
const jobs = useLiveList(live.jobs, { filter: { where: { field: 'status', op: 'in', value: ['queued', 'running'] } }, limit: 4 })

// The last six whole months; the one that has just begun would look like a fall.
const months = computed(() => (orders.data.value ?? []).slice(-7, -1))
const nameOf = (month: string, style: 'short' | 'long'): string => formatDateTime(`${month}-01T00:00`, locale.value, { month: style })
const categories = computed(() => months.value.map(({ month }) => ({ key: month, label: nameOf(month, 'long'), short: nameOf(month, 'short') })))
const lastMonth = computed(() => months.value.at(-1))
const share = computed(() => (all.total.value ? (active.total.value ?? 0) / all.total.value : null))
const count = (value: number): string => formatNumber(value, locale.value)
const money = (value: number): string => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

const reads = [orders, all, active, open, largest, jobs]
const failed = computed(() => reads.some(read => read.error.value !== undefined))
const stale = computed(() => reads.some(read => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined) read.retry()
}
</script>

<template>
  <Page data-page="home.dashboard">
    <PageHeader :title="t('home.mosaic.title')">
      <template #actions>
        <Badge v-if="stale" variant="warning" dot>{{ t('ui.stale') }}</Badge>
        <Button variant="primary" to="/orders">{{ t('home.mosaic.allOrders') }}</Button>
      </template>
    </PageHeader>
    <Banner v-if="failed" variant="danger">
      {{ t('home.mosaic.failed') }}
      <template #action><Button size="sm" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>

    <div class="mosaic">
      <section class="mosaic__lead" :aria-label="t('home.mosaic.perMonth')">
        <BrandPanel plain>
          <Skeleton v-if="orders.loading.value" shape="rect" height="14rem" width="100%" />
          <template v-else-if="lastMonth && months.some(month => month.orders > 0)">
            <h2 class="mosaic__sentence">{{ t('home.mosaic.lead', { count: count(lastMonth.orders), month: nameOf(lastMonth.month, 'long') }) }}</h2>
            <Chart class="mosaic__chart" ground="chrome" type="bar" whole values :label="t('home.mosaic.perMonth')" :by="t('home.mosaic.month')" :categories="categories" :series="[{ key: 'orders', label: t('home.mosaic.perMonth'), values: months.map(month => month.orders) }]" :highlight="lastMonth.month" :format="count" />
          </template>
          <p v-else>{{ orders.error.value ? t('ui.emptyFailed') : t('home.mosaic.empty') }}</p>
        </BrandPanel>
      </section>

      <Card :title="t('home.mosaic.activeShare')" as="section">
        <ProgressRing
          size="lg" :label="t('home.mosaic.activeNote')" :value="share" :loading="all.loading.value || active.loading.value"
          :missing="all.error.value || active.error.value ? t('ui.emptyFailed') : undefined" :detail="t('home.mosaic.activeOf', { active: count(active.total.value ?? 0), all: count(all.total.value ?? 0) })"
        />
      </Card>
      <StatusTile :label="t('home.mosaic.open')" :value="open.total.value ?? null" :missing="open.error.value && t('ui.emptyFailed')" :note="t('home.mosaic.openNote')" :loading="open.loading.value" :to="{ path: '/orders', query: { tab: 'open' } }" />

      <Card class="mosaic__wide" :title="t('home.mosaic.largest')" as="section">
        <BarList
          :label="t('home.mosaic.largest')" :items="largest.items.value.map(customer => ({ key: customer.id, label: customer.name, value: customer.revenue, to: `/customers/${customer.id}` }))"
          :format="money" :loading="largest.loading.value"
        >
          <template v-if="largest.error.value" #empty>{{ t('ui.emptyFailed') }}</template>
        </BarList>
      </Card>
      <Card class="mosaic__wide" :title="t('home.mosaic.jobs')" as="section">
        <Skeleton v-if="jobs.loading.value" :lines="2" />
        <div v-else-if="jobs.items.value.length > 0" class="mosaic__stack"><JobProgress v-for="job in jobs.items.value" :key="job.id" :job="job" variant="inline" /></div>
        <p v-else-if="jobs.error.value" class="mosaic__unread">{{ t('ui.emptyFailed') }}</p>
        <EmptyState v-else :title="t('home.mosaic.noJobs')" icon="circle-check" />
      </Card>
    </div>
  </Page>
</template>

<style scoped>
.mosaic { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--ui-space-4); }
.mosaic__lead { grid-column: span 3; grid-row: span 2; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: hidden; }
.mosaic__wide { grid-column: span 2; }
.mosaic__sentence { max-width: 20ch; font-size: var(--ui-text-2xl); }
.mosaic__chart { margin-top: auto; }
.mosaic__stack { display: grid; gap: var(--ui-space-3); }
.mosaic__unread { font-size: var(--ui-text-sm); color: var(--ui-muted); }
@media (max-width: 64rem) {
  .mosaic { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .mosaic__lead { grid-column: 1 / -1; }
}
@media (max-width: 48rem) {
  .mosaic { grid-template-columns: minmax(0, 1fr); }
  .mosaic__wide { grid-column: auto; }
}
</style>
