// JobProgress mounted (D69): Cancel and Retry call the jobs mutations; a list row's result comes
// from the item read.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, ref, type Component } from 'vue'
import { ApiError } from '../../../demo/src/api/runtime'
import { useLive } from '../../../demo/src/api/vue'
import { calls, live, type Job } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { unread } from '../../steady'
import { toasts } from '../../Toast/toast'
import { onScreen, type JobLike } from './job'
import JobProgress from './JobProgress.vue'
import JobTray from './JobTray.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

/** As long as somebody needs to read a new Button. */
const reading = () => new Promise((resolve) => setTimeout(resolve, unread + 20))
const button = (action: string) => view?.root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`) ?? null
const resultRoute = () => '/files'

test('a list row that succeeded reads its result from the item and offers it', async () => {
  const row: Job = { ...{ id: 'job-1', queue: 'default', kind: 'export', status: 'succeeded', attempt: 1, maximumAttempts: 10, progress: 100, progressMessage: '' },
    result: null, error: '', errorClass: null, cancelRequested: false, createdAt: '2026-11-01T00:00:00Z', finishedAt: '2026-11-01T00:00:00Z' }
  view = mount(JobProgress as Component, () => ({ job: row, target: live['jobs.item'], resultRoute }))
  expect(button('openResult')).toBeNull()
  await settle()
  expect(button('openResult')).not.toBeNull()
})

test('without the item read a list row offers no result', async () => {
  view = mount(JobProgress as Component, () => ({ job: { id: 'job-1', kind: 'export', status: 'succeeded', progress: 100, result: null }, resultRoute }))
  await settle()
  expect(button('openResult')).toBeNull()
})

test('Retry runs a dead job again, and done fires for each run', async () => {
  const done: unknown[] = []
  view = mount(JobProgress as Component, () => ({ target: live['jobs.item'], id: 'job-2', cancel: calls.cancelJob, retry: calls.retryJob, onDone: (job: Job, seen: boolean) => done.push([job.status, seen]) }))
  await settle()
  expect(view.root.textContent).toContain('Running it again will fail the same way')
  expect(button('cancelJob')).toBeNull()
  button('retryJob')?.click()
  await settle()
  expect(['queued', 'running']).toContain(view.engine.store.tables.jobs.find((job) => job.id === 'job-2')?.status ?? '')
  expect(button('retryJob')).toBeNull()
  // Cancel stands where Run again stood: a second press was meant for that one.
  button('cancelJob')?.click()
  await reading()
  await settle(8)
  // The first had failed before anybody looked.
  expect(done).toEqual([['failed', false], ['succeeded', true]])
})

test('Cancel stops a running job', async () => {
  const id = ref('job-1')
  view = mount(JobProgress as Component, () => ({ target: live['jobs.item'], id: id.value, cancel: calls.cancelJob, retry: calls.retryJob }))
  const jobs = view.engine.store.tables.jobs
  // One that nothing runs in the fake, so that it does not end by itself on the way.
  view.engine.context.insert('jobs', { ...jobs.find((job) => job.id === 'job-1')!, id: 'job-9', status: 'running', progress: 10, result: null, finishedAt: null })
  id.value = 'job-9'
  await settle()
  button('cancelJob')?.click()
  await settle()
  expect(jobs.find((job) => job.id === 'job-9')?.status).toBe('cancelled')
  expect(view.root.textContent).toContain('Cancelled')
  expect(button('cancelJob')).toBeNull()
})

test('a refused call says so beside the job', async () => {
  view = mount(JobProgress as Component, () => ({ target: live['jobs.item'], id: 'job-3', cancel: calls.cancelJob }))
  await settle()
  view.engine.store.update('jobs', 'job-3', { status: 'succeeded', progress: 100 })
  button('cancelJob')?.click()
  await settle()
  expect(view.root.querySelector('[role="alert"]')?.textContent).toContain('The job changed meanwhile')
})

test('a refusal belongs to its job: another id shows none', async () => {
  const id = ref('job-3')
  view = mount(JobProgress as Component, () => ({ target: live['jobs.item'], id: id.value, cancel: calls.cancelJob }))
  await settle()
  view.engine.store.update('jobs', 'job-3', { status: 'succeeded', progress: 100 })
  button('cancelJob')?.click()
  await settle()
  expect(view.root.querySelector('[role="alert"]')).not.toBeNull()
  id.value = 'job-1'
  await settle()
  expect(view.root.textContent).toContain('Export')
  expect(view.root.querySelector('[role="alert"]')).toBeNull()
})

test('a list row whose result read lost its socket reads it again once the socket is back', async () => {
  const row = ref<Job | undefined>()
  // The page's own live read keeps the connection needed, as live.jobs does under a list.
  const Page = defineComponent(() => {
    useLive(live['jobs.item'], { id: 'job-1' })
    return () => (row.value === undefined ? null : h(JobProgress, { job: row.value, target: live['jobs.item'], resultRoute }))
  })
  view = mount(Page as Component)
  await settle()
  const succeeded = view.engine.store.tables.jobs.find((job) => job.id === 'job-1')
  if (succeeded === undefined) throw new Error('job-1 is seeded')
  row.value = { ...succeeded, status: 'succeeded', result: null }
  await settle(0)
  await Promise.resolve()
  view.engine.store.dropSockets() // the item read is on its way and is lost with the socket
  await settle(8)
  expect(button('openResult')).not.toBeNull()
})

test('a result read lost with the socket on a page without a live read offers Retry', async () => {
  const row = ref<Job | undefined>()
  view = mount(defineComponent(() => () => (row.value === undefined ? null : h(JobProgress, { job: row.value, target: live['jobs.item'], resultRoute }))) as Component)
  await settle()
  const succeeded = view.engine.store.tables.jobs.find((job) => job.id === 'job-1')
  if (succeeded === undefined) throw new Error('job-1 is seeded')
  row.value = { ...succeeded, status: 'succeeded', result: null }
  await settle(0)
  await Promise.resolve()
  view.engine.store.dropSockets() // no subscription keeps the socket needed: it goes idle, never open
  await settle(8)
  expect(button('openResult')).toBeNull()
  expect(view.root.querySelector('[role="alert"]')).not.toBeNull()
  button('retryResult')?.click()
  await settle()
  expect(button('openResult')).not.toBeNull()
  expect(view.root.querySelector('[role="alert"]')).toBeNull()
})

test('a status named like an Object member shows as it is', async () => {
  view = mount(JobProgress as Component, () => ({ job: { id: 'a', kind: 'export', status: 'constructor', progress: null } }))
  await settle()
  expect(view.root.textContent).toContain('constructor')
})

const row = (patch: Partial<JobLike>): JobLike => ({ id: 'a', kind: 'monthlyReport', status: 'running', progress: null, ...patch })
const ago = (seconds: number): string => new Date(Date.now() - seconds * 1000).toISOString()

test('another id: until its job is there nothing of the one before can be seen or stopped', async () => {
  const id = ref('job-3')
  view = mount(JobProgress as Component, () => ({ target: live['jobs.item'], id: id.value, title: 'Stock', cancel: calls.cancelJob }))
  await settle()
  expect(button('cancelJob')).not.toBeNull()
  id.value = 'job-2'
  await nextTick()
  expect([button('cancelJob'), view.root.querySelector('.ui-job__wait') !== null]).toEqual([null, true])
  await settle()
  expect(view.root.textContent).toContain('cus-981')
})

test('a job that the page changes in place ends all the same, and functions of the page stop and repeat it', async () => {
  const done: string[] = []
  const asked: string[] = []
  const job = reactive(row({}))
  view = mount(JobProgress as Component, () => ({ job, cancel: async ({ id }: JobLike) => asked.push(`cancel ${id}`), retry: async ({ id }: JobLike) => asked.push(`retry ${id}`), onDone: ({ status }: JobLike) => done.push(status) }))
  await settle()
  const press = (): void => view!.root.querySelector<HTMLElement>('.ui-job__action button')!.click()
  press()
  await settle()
  job.status = 'failed'
  await reading()
  press()
  await settle()
  job.status = 'running'
  await settle()
  job.status = 'succeeded'
  await settle()
  expect([done, asked]).toEqual([['failed', 'succeeded'], ['cancel a', 'retry a']])
})

test('a result that a broken server does not give is asked for again, one that is gone is not', async () => {
  for (const [status, retries] of [[500, true], [429, true], [404, false]] as const) {
    const job = ref(row({ id: 'job-1' }))
    view = mount(JobProgress as Component, () => ({ job: job.value, target: live['jobs.item'], resultRoute }))
    const { connection } = view.pair.value
    connection.query = (async () => { throw new ApiError(status, null) }) as typeof connection.query
    job.value = row({ id: 'job-1', status: 'succeeded', result: null })
    await settle()
    expect(button('retryResult') !== null).toBe(retries)
    view.unmount()
  }
  view = undefined
})

test('only what is on the screen counts as seen, not what is far down on the page', async () => {
  const globals = globalThis as Record<string, unknown>
  const { IntersectionObserver } = globals
  let tell!: (inside: boolean) => void
  globals['IntersectionObserver'] = class { constructor(run: (entries: { isIntersecting: boolean }[]) => void) { tell = (isIntersecting) => run([{ isIntersecting }]) } observe(): void { tell(false) } disconnect(): void {} }
  try {
    view = mount(JobProgress as Component, () => ({ job: row({ id: 'far' }) }))
    await settle()
    expect(onScreen.has('far')).toBe(false)
    tell(true)
    await settle()
    expect(onScreen.has('far')).toBe(true)
  } finally {
    globals['IntersectionObserver'] = IntersectionObserver
  }
})

test('a worker that went quiet is said once aloud, not with every second', async () => {
  view = mount(JobProgress as Component, () => ({ title: 'Price list', job: row({ startedAt: ago(120), heartbeatAt: ago(60), progress: 51 }) }))
  await settle()
  expect(view.root.querySelector('[role=status]')!.textContent).toBe('Price list. No update for a while')
})

test('it says what it was told and no more: waiting, running, how long still, who went quiet', async () => {
  const job = ref(row({ status: 'queued', ahead: 2 }))
  view = mount(JobProgress as Component, () => ({ job: job.value }))
  const text = (): string => view!.root.querySelector('.ui-job__line')!.textContent!
  await settle()
  expect(view.root.querySelector('.ui-job__name')!.textContent).toBe('Monthly report')
  expect(text()).toBe('Waiting, 2 ahead')
  job.value = row({ startedAt: ago(5), progress: 50, progressMessage: 'row 5 of 10' })
  await settle()
  // Five seconds are nothing to reckon with.
  expect(text()).toBe('Row 5 of 1050%, 5s so far')
  job.value = row({ startedAt: ago(120), progress: 51, progressMessage: 'row 6 of 10', attempt: 2, maximumAttempts: 10 })
  await settle()
  expect(text()).toBe('Row 6 of 10, attempt 2 of 1051%, about 2 min left')
  job.value = row({ startedAt: ago(120), heartbeatAt: ago(60), progress: 51 })
  await settle()
  expect(text()).toStartWith('No update for 1m 00s')
  job.value = row({ status: 'cancelled', progress: 51, finishedAt: ago(0) })
  await settle()
  expect(text()).toStartWith('Cancelled at 51%')
})

test('a failure begins with its cause; what came out of a success stands in its line', async () => {
  const job = ref(row({ status: 'failed', error: 'row 214: no such customer', errorClass: 'permanent' }))
  view = mount(JobProgress as Component, () => ({ job: job.value, variant: 'inline', outcome: () => ({ text: '471 of 476 rows', warning: true }) }))
  await settle()
  expect(view.root.querySelector('.ui-job__state')!.textContent).toBe('Row 214: no such customerRunning it again will fail the same way until the cause is fixed.')
  // Its sign stands at the start of the line like the others, and says so.
  expect(view.root.querySelector('.ui-job__now > svg')!.getAttribute('aria-label')).toBe('Failed')
  expect(view.root.querySelector('[role=status]')).toBeNull()
  job.value = row({ status: 'succeeded', result: { rows: 471 } })
  await settle()
  expect(view.root.querySelector('.ui-job__line')!.textContent).toContain('471 of 476 rows')
})

test('JobTray counts what runs, says once what ended off the screen, and leads to its result', async () => {
  const jobs = ref([row({ id: 'job-1' }), row({ id: 'b', status: 'succeeded' })])
  const watching = ref(false)
  view = mount(defineComponent(() => () => h('div', [
    h(JobTray as Component, { jobs: jobs.value, title: ({ id }: JobLike) => `Report ${id}`, target: live['jobs.item'], resultRoute }),
    watching.value ? h(JobProgress as Component, { job: jobs.value[0] }) : null,
  ])))
  await settle()
  expect(view.root.querySelector('button')!.textContent).toContain('1 running')
  jobs.value = [row({ id: 'job-1', status: 'succeeded' }), jobs.value[1]!]
  await settle()
  expect(toasts.map(({ message }) => message)).toEqual(['Report job-1 is ready'])
  expect(toasts[0]!.action?.label).toBe('Open result')
  expect(view.root.querySelector('button')!.textContent).toContain('1 finished')
  // A page that shows it is as good as the list: nothing is left to be looked at.
  watching.value = true
  await settle()
  expect(view.root.querySelector('button')).toBeNull()
  // One that is on the screen says it itself.
  jobs.value = [row({ id: 'c' })]
  await settle()
  expect(view.root.querySelector('button')!.textContent).toContain('1 running')
  jobs.value = [row({ id: 'c', status: 'failed' })]
  await settle()
  expect(toasts).toHaveLength(1)
  expect([...view.root.querySelectorAll('button')].map(({ textContent }) => textContent)).not.toContain('1 finished')
})
