<script setup lang="ts">
// Dashboard recipe (D8, showing-live-data): the sheet of the day. What was ordered, with one figure that
// leads and a bar for each week; what waits for somebody, each line a link to the rows it counts, and on a
// phone the first thing; the newest orders; and what ran in the background. The page reads and leads on.
import { computed, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveConnection, useLiveList } from '@/api/vue'
// In a project: import { calls, live, type OrderStatus } from '@/api/api'
import { calls, live, type OrderStatus } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import { useConfirm } from '../../ui/Dialog/confirm'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Table, { type TableColumn } from '../../ui/Table/Table.vue'
import { toast } from '../../ui/Toast/toast'
import JobProgress from '../../ui/blocks/JobProgress/JobProgress.vue'
import type { JobLike } from '../../ui/blocks/JobProgress/job'
import { useFailure } from '../../ui/failure'
import { formatAge, formatCurrency, formatDateTime } from '../../ui/format'
import { usePhone } from '../../ui/media'
import { useNow } from '../../ui/now'
import { useSteady } from '../../ui/steady'
import OrdersPlaced from './OrdersPlaced.vue'
import WaitingList, { type Waiting } from './WaitingList.vue'
import { messages } from './messages'

const { t, locale } = useI18n({ useScope: 'global', messages })
const now = useNow()
const connection = useLiveConnection()
const euro = (value: number): string => formatCurrency(value, locale.value, 'EUR', { maximumFractionDigits: 0 })

// The server adds up (D117): a sum over the rows of a list page is wrong from the first order it leaves out.
const sales = useLive(live.sales)
const steps = useLive(live['orders.distinct'], () => ({ field: 'status' as const }))
const unpaid = useLive(live.ordersWaiting)
// A count is the total of a page of one row.
const onHold = useLiveList(live.customers, { filter: { where: { field: 'status', op: 'eq', value: 'onHold' } }, limit: 1 })
const recent = useLiveList(live.orders, { limit: 6, mode: 'cursor' })
// What failed and what runs are read each by itself: no number of other jobs pushes them off the page.
const recently = { field: 'finishedAt', op: 'gte', value: { relative: '-36h' } } as const
const broken = useLiveList(live.jobs, { filter: { where: { and: [{ field: 'status', op: 'eq', value: 'failed' }, recently] } }, limit: 5 })
const going = useLiveList(live.jobs, { filter: { where: { field: 'status', op: 'in', value: ['queued', 'running'] } }, limit: 5 })
// The ended ones too, or a job would vanish in the moment it is done.
const ended = useLiveList(live.jobs, { filter: { where: { and: [{ field: 'status', op: 'in', value: ['succeeded', 'cancelled'] }, recently] } }, limit: 3 })

const reads = [sales, steps, unpaid, onHold, recent, broken, going, ended]
const { failure, trying } = useFailure(...reads)
/** Nothing came at all: one notice for the page, instead of the same sentence in every card. */
const down = computed(() => (trying.value || reads.every(read => read.error.value)) && [sales, steps, unpaid].every(read => !read.data.value) && [onHold, recent, broken, going, ended].every(read => read.items.value.length === 0))
const stale = computed(() => reads.some(read => read.stale.value && !read.loading.value && read.error.value === undefined))
function retry(): void {
  for (const read of reads) if (read.error.value !== undefined) read.retry()
}
const countOf = (status: OrderStatus): number | undefined => steps.data.value && (steps.data.value.find(entry => entry.value === status)?.count ?? 0)
/** Before the first order there is nothing to add up; a customer on hold or a failed import can wait for somebody all the same. */
const fresh = computed(() => steps.data.value?.length === 0 && !steps.error.value)

// ---- what waits, the worst first; what is 0 is left out, and so is what could not be read: the list says that it is not whole ----
interface Line { read: { error: Readonly<Ref<unknown>> }; key: string; count: number | undefined; to: Waiting['to']; late?: Waiting['late'] }
const waiting = computed<Waiting[]>(() => {
  const open = unpaid.data.value
  const toPay = { tab: 'open' }
  const lines: Line[] = [
    {
      read: unpaid, key: 'open', count: open?.orders, to: { path: '/orders', query: toPay },
      ...(open && open.late > 0 && { late: { text: t('home.dashboard.waiting.late', { count: open.late, total: formatCurrency(open.lateTotal, locale.value, 'EUR') }, open.late), to: { path: '/orders', query: { ...toPay, dueAt: `..${open.at}` } } } }),
    },
    { read: steps, key: 'paid', count: countOf('paid'), to: { path: '/orders', query: { tab: 'paid' } } },
    { read: steps, key: 'draft', count: countOf('draft'), to: { path: '/orders', query: { tab: 'draft' } } },
    { read: onHold, key: 'onHold', count: onHold.total.value, to: { path: '/customers', query: { tab: 'onHold' } } },
  ]
  return lines.filter(({ count, read }) => (count === undefined ? read.error.value === undefined : count > 0)).map(({ read: _, ...line }) => ({ ...line, text: t(`home.dashboard.waiting.${line.key}`, line.count ?? 0) }))
})
/** Also while it is tried again: a number from before looks like one of now. */
const { failure: waitingUnread } = useFailure(steps, unpaid, onHold, broken)
/** A failed job waits for somebody, the others are only told of. Of each there are five, and the others with a press. */
const beyond = (list: typeof broken): number => (list.total.value ?? 0) - list.items.value.length
const showAll = (list: typeof broken): void => { list.limit.value = 100 }
/** The next one moves up under the same Button, and the focus goes to it: a second Enter is not for a job nobody has looked at. */
const steady = useSteady(() => broken.items.value.map(({ id }) => id).join() || undefined)
/** It leaves what waits for the list at the foot of the page, which may be out of sight: that it runs is said, or it seems to be gone. */
async function runAgain(job: JobLike): Promise<void> {
  await connection.value.call(calls.retryJob, { id: job.id }, undefined)
  toast({ message: t('home.dashboard.jobs.again', { name: jobName(job.kind) }) })
}
// What a job has done until now is lost with it, and it does not run again.
const confirm = useConfirm()
async function cancel(job: JobLike): Promise<void> {
  const stop = () => connection.value.call(calls.cancelJob, { id: job.id }, undefined)
  if (job.status === 'queued') await stop()
  else await confirm({ title: t('home.dashboard.jobs.stop', { name: jobName(job.kind) }), text: t('home.dashboard.jobs.stopText'), action: t('home.dashboard.jobs.stopAction'), cancel: t('home.dashboard.jobs.goOn'), danger: true, call: 'cancelJob', run: stop })
}
const jobs = computed(() => [...new Map([...ended.items.value, ...going.items.value].map(job => [job.id, job])).values()].sort((one, other) => (one.createdAt < other.createdAt ? 1 : -1)))
/** Before the first order this card is there only for what waits. */
const nothing = computed(() => waiting.value.every(({ count }) => count === undefined) && broken.items.value.length === 0)

// On a phone the one card stands under the other, and what one has to do comes before how things go. In the order of the page
// and not by CSS, so that the keys and a screen reader go the way the eye does.
const phone = usePhone()
const top = computed(() => (phone.value ? ['waiting', 'sales'] as const : ['sales', 'waiting'] as const).filter(part => !fresh.value || (part === 'waiting' && !nothing.value)))

// ---- the newest orders ----
const columns = computed<TableColumn[]>(() => [
  { key: 'number', label: t('home.dashboard.recent.number'), figures: true, phone: 'detail' },
  { key: 'customerName', label: t('home.dashboard.recent.customer'), phone: 'title', wrap: true },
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

    <EmptyState v-if="down" kind="failed" :title="t('home.dashboard.unread')"><template #action><Button :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template></EmptyState>
    <Banner v-else-if="failure" variant="danger">
      {{ t('home.dashboard.failed') }}
      <template #action><Button size="sm" :loading="trying" @click="retry">{{ t('ui.retry') }}</Button></template>
    </Banner>

    <EmptyState v-if="fresh" kind="first-use" :title="t('home.dashboard.first.title')" :description="t('home.dashboard.first.text')">
      <template #action><Button variant="primary" to="/customers">{{ t('home.dashboard.first.action') }}</Button></template>
    </EmptyState>

    <template v-if="!down">
      <div v-if="top.length > 0" class="dashboard__top" :data-alone="top.length === 1 || undefined">
        <template v-for="part in top" :key="part">
          <OrdersPlaced v-if="part === 'sales'" :sales="sales.data.value" :loading="sales.loading.value" :failed="sales.error.value !== undefined" :euro="euro" />
          <Card v-else :title="t('home.dashboard.waiting.title')" as="section">
            <WaitingList :items="waiting" :pending="broken.loading.value" :unread="waitingUnread ? t('home.dashboard.waiting.unread') : undefined">
              <template v-if="broken.items.value.length > 0" #default>
                <ul class="dashboard__jobs" :data-under="waiting.length > 0 || undefined" v-bind="steady">
                  <li v-for="job in broken.items.value" :key="job.id"><JobProgress :job="job" :title="jobName(job.kind)" variant="inline" :retry="runAgain" /></li>
                  <li v-if="beyond(broken) > 0"><Button size="sm" variant="ghost" :loading="broken.stale.value" @click="showAll(broken)">{{ t('home.dashboard.jobs.moreBroken', beyond(broken)) }}</Button></li>
                </ul>
              </template>
            </WaitingList>
          </Card>
        </template>
      </div>

      <Card v-if="!fresh" :title="t('home.dashboard.recent.title')" as="section" flush>
        <template #actions><Button variant="ghost" size="sm" to="/orders">{{ t('home.dashboard.recent.all') }}</Button></template>
        <Table
          :columns="columns" :rows="recent.items.value" row-key="id" :row-to="row => `/orders/${row.id}`" :caption="t('home.dashboard.recent.caption')"
          :loading="recent.loading.value" :loading-rows="6" :error="recent.error.value && t('ui.emptyFailed')"
        >
          <!-- The link leads to the order: a customer with two of them would have two links of one name. -->
          <template #cell-customerName="{ row }">{{ row.customerName }}<span class="ui-visually-hidden">, {{ row.number }}</span></template>
          <template #cell-createdAt="{ row }">{{ formatAge(row.createdAt, locale, now) }}</template>
          <template #cell-status="{ row }"><Badge v-if="row.late" variant="danger">{{ t('home.dashboard.status.late') }}</Badge><template v-else>{{ t(`home.dashboard.status.${row.status}`) }}</template></template>
          <template #cell-total="{ row }">{{ formatCurrency(row.total, locale, row.currency) }}</template>
        </Table>
      </Card>

      <Card v-if="jobs.length > 0" :title="t('home.dashboard.jobs.title')" as="section">
        <ul class="dashboard__jobs">
          <li v-for="job in jobs" :key="job.id"><JobProgress :job="job" :title="jobName(job.kind)" variant="inline" :cancel="cancel" :retry="calls.retryJob" /></li>
          <li v-if="beyond(going) > 0"><Button size="sm" variant="ghost" :loading="going.stale.value" @click="showAll(going)">{{ t('home.dashboard.jobs.moreGoing', beyond(going)) }}</Button></li>
        </ul>
      </Card>
    </template>
  </Page>
</template>

<style scoped>
/* What was ordered leads and has two thirds beside what waits; both have the whole width where a Card
   carries its title in a margin beside itself. */
.dashboard__top { display: grid; grid-template-columns: minmax(0, 1fr); gap: inherit; }
@media (min-width: 64rem) { .dashboard__top:not([data-alone]) { grid-template-columns: minmax(0, 9fr) minmax(0, 5fr); gap: var(--ui-grid-gap); } }
@container style(--ui-card-title: beside) { .dashboard__top:not([data-alone]) { grid-template-columns: minmax(0, 1fr); gap: inherit; } }

/* A row holds a Button, so its words stand lower than the title beside it. */
.dashboard__jobs { display: grid; gap: var(--ui-space-2); margin: calc(-1 * var(--ui-space-3)) 0 0; padding: 0; list-style: none; }
.dashboard__jobs[data-under] { margin-block-start: var(--ui-space-2); padding-block-start: var(--ui-space-2); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
</style>
