<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLiveConnection, useLiveList } from '@/api/vue'
import { calls, live } from '@/fake/api'
import { useWorker, type Run } from '@/fake/worker'
import JobProgress from './JobProgress.vue'
import JobTray from './JobTray.vue'
import type { JobLike } from './job'
import Button from '../../Button/Button.vue'
import Dialog from '../../Dialog/Dialog.vue'
import Table from '../../Table/Table.vue'
import Toast from '../../Toast/Toast.vue'
import { formatDateTime } from '../../format'
import { now } from '../../now'

const ago = (seconds: number): string => new Date(now().getTime() - seconds * 1000).toISOString()

// The accounts of a coffee roaster. What each job does is said by the page, with what tells this run from the last one:
// the server knows only its kind.
const file = { status: 'succeeded', progress: 100, result: { file: true } }
const imported = (skipped: number) => ({ status: 'succeeded', progress: 100, result: { rows: 476, skipped } })
/** Row 214 names nobody: the import stops there each time, until somebody leaves it out. */
const without214 = ref(false)
const customers = (share: number): string => `customer ${Math.round(share * 476)} of 476`
const row = (share: number): string => `row ${Math.max(1, Math.round(share * 476))} of 476`
const list: (Run & { title: string })[] = reactive([
  { title: 'Revenue by customer, November', lasts: 213, moves: true, says: customers, ends: () => file, job: { id: 'november', kind: 'report', status: 'running', progress: 45, progressMessage: customers(0.45), startedAt: ago(96) } },
  { title: 'Address list of the trade fair', lasts: 14, says: row, ends: () => (without214.value ? imported(1) : { status: 'failed', progress: 45, error: 'row 214 names the customer cus-981, who does not exist', errorClass: 'permanent' }), job: { id: 'fair', kind: 'import', status: 'failed', progress: 45, error: 'row 214 names the customer cus-981, who does not exist', errorClass: 'permanent', createdAt: ago(7300), finishedAt: ago(7260) } },
  { title: 'Orders of 2026 for the tax adviser', lasts: 12, ends: () => file, job: { id: 'orders', kind: 'export', status: 'queued', progress: null, ahead: 2, createdAt: ago(8) } },
  { title: 'Address list of the newsletter', lasts: 12, says: row, ends: () => imported(0), job: { id: 'newsletter', kind: 'import', status: 'running', progress: null, startedAt: ago(12) } },
  { title: 'Stock of all three warehouses', lasts: 12, ends: () => file, job: { id: 'stock', kind: 'stock', status: 'running', progress: 62, progressMessage: 'warehouse 2 of 3', attempt: 3, maximumAttempts: 10, startedAt: ago(41) } },
  { title: 'Price list for the shops', lasts: 12, ends: () => file, job: { id: 'prices', kind: 'export', status: 'running', progress: 38, heartbeatAt: ago(75), startedAt: ago(130) } },
  { title: 'Orders of 2025', lasts: 12, ends: () => file, job: { id: 'orders-2025', kind: 'export', status: 'failed', progress: 20, error: '', errorClass: 'lease_expired', createdAt: ago(99000), finishedAt: ago(98700) } },
  { title: 'Revenue by customer, October', lasts: 12, ends: () => file, job: { id: 'october', kind: 'report', ...file, createdAt: ago(6200), finishedAt: ago(5980) } },
  { title: 'Address list of the open day', lasts: 12, ends: () => imported(5), job: { id: 'open-day', kind: 'import', ...imported(5), createdAt: ago(9100), finishedAt: ago(9060) } },
  { title: 'Labels for Friday', lasts: 12, ends: () => file, job: { id: 'labels', kind: 'labels', status: 'cancelled', progress: 45, createdAt: ago(120000), finishedAt: ago(119900) } },
])
const worker = useWorker(list)
const [current, fair, ...others] = list
/** What came out of an import; a report just has a file. */
const outcome = (result: unknown) => {
  const { rows: all, skipped } = result as { rows?: number; skipped?: number }
  return skipped === undefined ? undefined : skipped > 0 ? { text: `${all! - skipped} of ${all} addresses, ${skipped} skipped`, warning: true as const } : `${all} addresses`
}

// The row that stopped the import, and the way on.
const wrong = ref(false)
const addresses = [
  { row: 'Row 213', name: 'Lina Vestergaard', customer: 'cus-117' },
  { row: 'Row 214', name: 'Tom Behrens', customer: 'cus-981, no such customer' },
  { row: 'Row 215', name: 'Café Morgen', customer: 'cus-064' },
]
const columns = [{ key: 'name', label: 'Name' }, { key: 'row', label: 'Row' }, { key: 'customer', label: 'Customer' }]
function skip(): void {
  wrong.value = false
  without214.value = true
  void worker.retry(fair!.job)
}

// Started here, followed here, and heard of on every page.
const { locale } = useI18n()
const connection = useLiveConnection()
const { items: jobs } = useLiveList(live.jobs, { limit: 6 })
const seeded: Record<string, string> = { 'job-1': 'Orders of 2026, first half', 'job-2': 'Address list of the coffee course', 'job-3': 'Revenue by customer, September' }
const nameOf = (job: JobLike): string => seeded[job.id] ?? `Revenue by customer, ${formatDateTime(job.createdAt!, locale.value)}`
const mine = ref<string>()
const starting = ref(false)
async function start(): Promise<void> {
  starting.value = true
  try {
    mine.value = (await connection.value.call(calls.startJob, {}, { kind: 'report' })).id
  } finally {
    starting.value = false
  }
}
/** The Button goes with the job: on to the one that starts another. */
function leave(): void {
  mine.value = undefined
  document.querySelector<HTMLElement>('[data-action=startJob]')?.focus()
}

// "Open result" leads to an address like any other: here to a window over the page.
const route = useRoute()
const router = useRouter()
const resultRoute = (result: unknown, job: JobLike) => (typeof result === 'object' && result !== null && ('file' in result || 'fileId' in result) ? { query: { result: job.id } } : undefined)
const liveJob = computed(() => jobs.value.find(({ id }) => id === route.query['result']))
const opened = computed({
  get: () => route.query['result'] !== undefined,
  set: (on) => { if (!on) void router.replace({ query: {} }) },
})
const openedTitle = computed(() => list.find(({ job }) => job.id === route.query['result'])?.title ?? (liveJob.value ? nameOf(liveJob.value) : ''))
const revenue = [['Nordlicht Cafés', '12,480.00'], ['Hafen Hotel', '9,310.50'], ['Café Morgen', '6,204.80'], ['Studio Lund', '3,118.00']].map(([name, amount]) => ({ name: name!, amount: amount! }))
const csv = `data:text/csv;charset=utf-8,${encodeURIComponent(`Customer;EUR\n${revenue.map(({ name, amount }) => `${name};${amount}`).join('\n')}\n`)}`
</script>

<template>
  <div class="demo">
    <section>
      <h2>Current export</h2>
      <JobProgress class="one" :title="current!.title" :job="current!.job" :cancel="worker.cancel" :result-route="resultRoute" />
    </section>

    <section>
      <h2>Failed import</h2>
      <JobProgress class="one" :title="fair!.title" :job="fair!.job" :outcome="outcome" :cancel="worker.cancel" :retry="worker.retry">
        <template #failure><Button size="sm" @click="wrong = true">Show row 214</Button></template>
      </JobProgress>
    </section>

    <section>
      <h2>Background jobs</h2>
      <ul class="rows">
        <li v-for="{ title, job } in others" :key="job.id"><JobProgress variant="inline" :title="title" :job="job" :result-route="resultRoute" :outcome="outcome" :cancel="worker.cancel" :retry="worker.retry" /></li>
      </ul>
    </section>

    <section>
      <h2>In the top bar</h2>
      <div class="bar">
        <span>Roastery</span>
        <JobTray :jobs="jobs" :title="nameOf" :target="live['jobs.item']" :result-route="resultRoute" :cancel="calls.cancelJob" :retry="calls.retryJob" />
      </div>
      <div class="start">
        <Button data-action="startJob" :loading="starting" @click="start">Create revenue report</Button>
        <Button v-if="mine" variant="ghost" @click="leave">Leave the page</Button>
      </div>
      <JobProgress v-if="mine" :id="mine" class="one" :title="nameOf" :target="live['jobs.item']" :cancel="calls.cancelJob" :retry="calls.retryJob" :result-route="resultRoute" />
    </section>

    <Toast />
    <Dialog v-model="wrong" title="Address list of the trade fair" description="Row 214 belongs to a customer who does not exist. The other 475 rows can be imported.">
      <Table :columns="columns" :rows="addresses" row-key="row" caption="Rows 213 to 215" />
      <template #actions="{ close }">
        <Button @click="close">Cancel</Button>
        <Button variant="primary" @click="skip">Import without row 214</Button>
      </template>
    </Dialog>
    <Dialog v-model="opened" :title="openedTitle" description="The first four rows.">
      <Table :columns="[{ key: 'name', label: 'Customer' }, { key: 'amount', label: 'EUR', align: 'end' }]" :rows="revenue" row-key="name" caption="First rows" />
      <template #actions="{ close }">
        <Button @click="close">Close</Button>
        <Button variant="primary" :href="csv" :download="`${openedTitle}.csv`">Download</Button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.demo { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h2 { margin-block-end: var(--ui-space-4); font-size: var(--ui-text-md); }
.one { max-inline-size: 36rem; }
.rows { margin: 0; padding: 0; list-style: none; }
.rows > li + li { border-block-start: 1px solid var(--ui-border); }
.bar { display: flex; align-items: center; justify-content: space-between; min-block-size: 3.5rem; padding-inline: var(--ui-space-4); border: 1px solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); font-weight: var(--ui-weight-semibold); }
.start { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block: var(--ui-space-4); }
@media (min-width: 60rem) { .demo { grid-template-columns: repeat(2, minmax(0, 1fr)); } .demo > :nth-child(n + 3) { grid-column: 1 / -1; } }
</style>
