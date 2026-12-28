<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useLiveConnection, useLiveList } from '@/api/vue'
import { calls, live } from '@/fake/api'
import JobProgress from './JobProgress.vue'
import JobTray from './JobTray.vue'
import type { JobLike } from './job'
import Button from '../../Button/Button.vue'
import Toast from '../../Toast/Toast.vue'
import { now } from '../../now'

const ago = (seconds: number): string => new Date(now().getTime() - seconds * 1000).toISOString()

// The accounts of a coffee roaster. What each job does is said by the page: the server knows only its kind.
const names: Record<string, string> = { report: 'Revenue by customer, November', import: 'Address list of the trade fair', export: 'Orders of 2026 for the tax adviser' }
const nameOf = (job: JobLike): string => names[job.kind] ?? 'Job'

// One that counts on by itself, so that the time left can be seen going down.
const rows = ref(214)
const counting = setInterval(() => { rows.value = rows.value >= 470 ? 214 : rows.value + 3 }, 1500)
onBeforeUnmount(() => clearInterval(counting))
const started = ago(96)
const report = computed<JobLike>(() => ({ id: 'counting', kind: 'report', status: 'running', progress: (rows.value / 476) * 100, progressMessage: `customer ${rows.value} of 476`, startedAt: started }))

const states: { title: string; job: JobLike }[] = [
  { title: 'Orders of 2026 for the tax adviser', job: { id: 's1', kind: 'export', status: 'queued', progress: null, ahead: 2, createdAt: ago(8) } },
  { title: 'Address list of the trade fair', job: { id: 's2', kind: 'import', status: 'running', progress: null, startedAt: ago(12) } },
  { title: 'Stock of all three warehouses', job: { id: 's3', kind: 'stock', status: 'running', progress: 62, progressMessage: 'warehouse 2 of 3', attempt: 3, maximumAttempts: 10, startedAt: ago(41) } },
  { title: 'Labels for Monday', job: { id: 's4', kind: 'labels', status: 'running', progress: 70, cancelRequested: true, startedAt: ago(20) } },
  { title: 'Price list for the shops', job: { id: 's5', kind: 'export', status: 'running', progress: 38, heartbeatAt: ago(75), startedAt: ago(130) } },
  { title: 'Revenue by customer, October', job: { id: 's6', kind: 'report', status: 'succeeded', progress: 100, createdAt: ago(6200), finishedAt: ago(5980), result: { fileId: 'fil-3' } } },
  { title: 'Address list of the open day', job: { id: 's7', kind: 'import', status: 'succeeded', progress: 100, createdAt: ago(9100), finishedAt: ago(9060), result: { rows: 476, skipped: 5 } } },
  { title: 'Address list of the trade fair', job: { id: 's8', kind: 'import', status: 'failed', progress: 60, error: 'row 214 names the customer cus-981, who does not exist', errorClass: 'permanent', createdAt: ago(7300), finishedAt: ago(7260) } },
  { title: 'Orders of 2025', job: { id: 's9', kind: 'export', status: 'failed', progress: 20, error: '', errorClass: 'lease_expired', createdAt: ago(99000), finishedAt: ago(98700) } },
  { title: 'Labels for Friday', job: { id: 's10', kind: 'labels', status: 'cancelled', progress: 45, createdAt: ago(120000), finishedAt: ago(119900) } },
]
/** What came out of an import; a report just has a file. */
const outcome = (result: unknown) => {
  const { rows: all, skipped } = result as { rows?: number; skipped?: number }
  return skipped ? { text: `${all! - skipped} of ${all} addresses, ${skipped} skipped`, warning: true as const } : undefined
}
const resultRoute = (result: unknown) => (typeof result === 'object' && result !== null && 'fileId' in result ? '/files' : undefined)

// Live: started here, followed here, and heard of on every page.
const connection = useLiveConnection()
const { items: jobs } = useLiveList(live.jobs, { limit: 6 })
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
</script>

<template>
  <div class="demo">
    <section>
      <h2>What somebody waits for</h2>
      <JobProgress class="one" title="Revenue by customer, November" :job="report" :cancel="calls.cancelJob" />
    </section>

    <section>
      <h2>From waiting to done</h2>
      <div class="grid">
        <JobProgress v-for="{ title, job } in states" :key="job.id" :title="title" :job="job" :result-route="resultRoute" :outcome="outcome" :cancel="calls.cancelJob" :retry="calls.retryJob">
          <template #failure="{ job: failed }"><Button v-if="failed.errorClass === 'permanent'" size="sm">Open row 214</Button></template>
        </JobProgress>
      </div>
    </section>

    <section>
      <h2>In a list</h2>
      <ul class="rows">
        <li v-for="{ title, job } in states" :key="job.id"><JobProgress variant="inline" :title="title" :job="job" :result-route="resultRoute" :outcome="outcome" :cancel="calls.cancelJob" :retry="calls.retryJob" /></li>
      </ul>
    </section>

    <section>
      <h2>Started here, heard of everywhere</h2>
      <div class="bar">
        <span>Roastery</span>
        <JobTray :jobs="jobs" :title="nameOf" :target="live['jobs.item']" :result-route="resultRoute" :cancel="calls.cancelJob" :retry="calls.retryJob" />
      </div>
      <div class="start">
        <Button data-action="startJob" :loading="starting" @click="start">Make the revenue report</Button>
        <Button v-if="mine" variant="ghost" @click="leave">Leave the page</Button>
      </div>
      <Toast />
      <JobProgress v-if="mine" :id="mine" :key="mine" class="one" title="Revenue by customer, November" :target="live['jobs.item']" :cancel="calls.cancelJob" :retry="calls.retryJob" :result-route="resultRoute" />
    </section>
  </div>
</template>

<style scoped>
.demo { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h2 { margin-block-end: var(--ui-space-4); font-size: var(--ui-text-md); }
.one { max-inline-size: 36rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr)); gap: var(--ui-space-4); align-items: start; }
.rows { margin: 0; padding: 0; list-style: none; }
.rows > li + li { border-block-start: 1px solid var(--ui-border); }
.bar { display: flex; align-items: center; justify-content: space-between; min-block-size: 3.5rem; padding-inline: var(--ui-space-4); border: 1px solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); font-weight: var(--ui-weight-semibold); }
.start { display: flex; gap: var(--ui-space-2); margin-block: var(--ui-space-4); }
</style>
