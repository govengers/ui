// JobProgress mounted (D69): Cancel and Retry call the jobs mutations; a list row's result comes
// from the item read.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, ref, shallowRef, type Component } from 'vue'
import { ApiError } from '../../../demo/src/api/runtime'
import { useLive } from '../../../demo/src/api/vue'
import { calls, live, type Job } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import { unread } from '../../steady'
import { toasts } from '../../Toast/toast'
import { onScreen, type JobLike } from './job'
import JobProgress from './JobProgress.vue'
import JobTray from './JobTray.vue'

usePopovers()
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
    result: null, error: '', errorClass: null, cancelRequested: false, createdAt: '2026-11-01T00:00:00Z', startedAt: '2026-11-01T00:00:00Z', finishedAt: '2026-11-01T00:00:00Z' }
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
  view.engine.store.update('jobs', 'job-2', { errorClass: 'permanent' })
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
  // The first had failed before anybody looked; nothing was mended, so the second one fails as well.
  expect(done).toEqual([['failed', false], ['failed', true]])
})

test('one that is run again hours later counts from its new start: the night is not in its time', async () => {
  view = mount(JobProgress as Component, () => ({ target: live['jobs.item'], id: 'job-2', retry: calls.retryJob }))
  const job = () => view!.engine.store.tables.jobs.find(({ id }) => id === 'job-2')!
  await settle()
  const before = job().startedAt!
  button('retryJob')!.click()
  await settle(8)
  expect(job().status).toBe('succeeded')
  expect(Date.parse(job().startedAt!) - Date.parse(before)).toBeGreaterThan(3_600_000)
  expect(view.root.querySelector('.ui-job__line')!.textContent).toStartWith('Done')
  expect(view.root.querySelector('.ui-job__line')!.textContent).not.toMatch(/\dh/)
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
  expect(view.root.textContent).toContain('The address service did not answer')
})

test('a job that the page changes in place ends all the same, and functions of the page stop and repeat it', async () => {
  const done: string[] = []
  const asked: string[] = []
  const job = reactive(row({}))
  view = mount(JobProgress as Component, () => ({ job, cancel: async ({ id }: JobLike) => asked.push(`cancel ${id}`), retry: async ({ id }: JobLike) => asked.push(`retry ${id}`), onDone: ({ status }: JobLike) => done.push(status) }))
  await settle()
  // A function has no name: the Buttons keep those of the calls, by which an agent finds them.
  button('cancelJob')!.click()
  await settle()
  job.status = 'failed'
  await reading()
  button('retryJob')!.click()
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
  let tell!: (share: number, of?: number) => void
  globals['IntersectionObserver'] = class { constructor(run: (entries: unknown[]) => void) { tell = (share, of = 800) => run([{ intersectionRatio: share, intersectionRect: { height: 60 * share }, rootBounds: { height: of } }]) } observe(): void { tell(0) } disconnect(): void {} }
  try {
    view = mount(JobProgress as Component, () => ({ job: row({ id: 'far' }) }))
    await settle()
    expect(onScreen.has('far')).toBe(false)
    // An edge at the foot of the window shows nobody how it ended.
    tell(0.2)
    await settle()
    expect(onScreen.has('far')).toBe(false)
    tell(0.6)
    await settle()
    expect(onScreen.has('far')).toBe(true)
    // Larger than the window it is seen all the same.
    tell(0.4, 40)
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
  const again = shallowRef<() => Promise<unknown>>()
  view = mount(JobProgress as Component, () => ({ job: job.value, variant: 'inline', retry: again.value, outcome: () => ({ text: '471 of 476 rows', warning: true }) }))
  await settle()
  // What another run would do is nothing to say where none is offered.
  expect(view.root.querySelector('.ui-job__state')!.textContent).toBe('Row 214: no such customer')
  again.value = async () => undefined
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
  // A page that shows it is as good as the list: nothing is left to be looked at, and its Toast goes.
  watching.value = true
  await settle()
  expect(view.root.querySelector('button')!.textContent!.trim()).toBe('Background jobs')
  expect(toasts).toHaveLength(0)
  // One that is on the screen says it itself.
  jobs.value = [row({ id: 'c' })]
  await settle()
  expect(view.root.querySelector('button')!.textContent).toContain('1 running')
  jobs.value = [row({ id: 'c', status: 'failed' })]
  await settle()
  expect(toasts).toHaveLength(0)
  expect([...view.root.querySelectorAll('button')].map(({ textContent }) => textContent)).not.toContain('1 finished')
})

test('while one job is being stopped another one can be, too', async () => {
  const asked: string[] = []
  const answers: (() => void)[] = []
  const id = ref('a')
  view = mount(JobProgress as Component, () => ({ job: row({ id: id.value }), title: id.value, cancel: (job: JobLike) => { asked.push(job.id); return new Promise<void>((resolve) => answers.push(resolve)) } }))
  await settle()
  const cancel = (): HTMLButtonElement => view!.root.querySelector<HTMLButtonElement>('.ui-job__action button')!
  cancel().click()
  await settle()
  expect(cancel().getAttribute('aria-busy')).toBe('true')
  id.value = 'b'
  await settle()
  expect(cancel().getAttribute('aria-busy')).not.toBe('true')
  await reading()
  cancel().click()
  await settle()
  expect(asked).toEqual(['a', 'b'])
  answers[0]!()
  await settle()
  expect(cancel().getAttribute('aria-busy')).toBe('true')
  answers[1]!()
})

test('a press that began on the Cancel of one job does not stop the next one in the same panel', async () => {
  const asked: string[] = []
  const id = ref('a')
  view = mount(JobProgress as Component, () => ({ job: row({ id: id.value }), cancel: async (job: JobLike) => asked.push(job.id) }))
  await settle()
  const cancel = (): HTMLButtonElement => view!.root.querySelector<HTMLButtonElement>('.ui-job__action button')!
  const before = cancel()
  id.value = 'b'
  await settle()
  // Another Button: what was pressed on the first one is not released on this one.
  expect(cancel()).not.toBe(before)
  cancel().click()
  await settle()
  expect(asked).toEqual([])
  await reading()
  cancel().click()
  await settle()
  expect(asked).toEqual(['b'])
})

test('one that failed and succeeded while nobody could see it is told as another end', async () => {
  const done: unknown[] = []
  const job = ref(row({ id: 'r', status: 'failed', finishedAt: ago(300) }))
  toasts.splice(0)
  view = mount(defineComponent(() => () => h('div', [
    h(JobProgress as Component, { job: job.value, onDone: ({ status }: JobLike, seen: boolean) => done.push([status, seen]) }),
    h(JobTray as Component, { jobs: [{ ...job.value, id: 'elsewhere' }], title: () => 'Price list' }),
  ])))
  await settle()
  job.value = row({ id: 'r', status: 'succeeded', finishedAt: ago(1) })
  await settle()
  expect(done).toEqual([['failed', false], ['succeeded', true]])
  expect(toasts.map(({ message }) => message)).toEqual(['Price list is ready'])
})

const skipped = { outcome: (result: unknown) => ({ text: `${(result as { rows: number }).rows} of 476 contacts, 5 skipped`, warning: true as const }) }

test('what came out is said with the end, aloud and in the Toast: five that were skipped are no plain success', async () => {
  const jobs = ref([row({ id: 'job-1' })])
  const answered = { ...row({ id: 'job-1', status: 'succeeded' }), result: { rows: 471 } }
  toasts.splice(0)
  for (const Part of [JobProgress, JobTray] as Component[]) {
    jobs.value = [row({ id: 'job-1' })]
    view = mount(Part, () => ({ ...(Part === JobTray ? { jobs: jobs.value } : { job: jobs.value[0], variant: 'inline' }), title: () => 'Contacts', target: live['jobs.item'], ...skipped }))
    const { connection } = view.pair.value
    connection.query = (async () => answered) as unknown as typeof connection.query
    await settle()
    jobs.value = [row({ id: 'job-1', status: 'succeeded', result: null })]
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 260))
    if (Part === JobTray) expect(toasts.map(({ message, detail, variant }) => [message, detail, variant])).toEqual([['Contacts is ready', '471 of 476 contacts, 5 skipped', 'warning']])
    else expect(document.querySelector('body > .ui-visually-hidden[role=status]')!.textContent).toBe('Contacts is ready. 471 of 476 contacts, 5 skipped.')
    view.unmount()
  }
  view = undefined
})

test('one that newer jobs have pushed out of the list is not counted: nobody could find it', async () => {
  const jobs = ref([row({ id: 'old' }), row({ id: 'keeps' })])
  view = mount(JobTray as Component, () => ({ jobs: jobs.value, title: ({ id }: JobLike) => id }))
  await settle()
  jobs.value = [row({ id: 'old', status: 'succeeded' }), row({ id: 'keeps', status: 'succeeded' })]
  await settle()
  expect(view.root.querySelector('button')!.textContent).toContain('2 finished')
  jobs.value = [row({ id: 'new', status: 'cancelled' }), jobs.value[1]!]
  await settle()
  expect(view.root.querySelector('button')!.textContent).toContain('1 finished')
})

test('asked to stop, a worker that is heard no more is said to be silent still', async () => {
  const job = ref(row({ cancelRequested: true, progress: 51, heartbeatAt: ago(5) }))
  view = mount(JobProgress as Component, () => ({ job: job.value }))
  const text = (): string => view!.root.querySelector('.ui-job__line')!.textContent!
  await settle()
  expect(text()).toStartWith('Stopping at the next step')
  job.value = row({ cancelRequested: true, progress: 51, heartbeatAt: ago(75) })
  await settle()
  expect(text()).toStartWith('Asked to stop, no update for 1m 15s')
})

test('a job that ends by itself keeps the focus that was on its Cancel', async () => {
  const job = ref(row({ id: 'k' }))
  view = mount(JobProgress as Component, () => ({ job: job.value, cancel: async () => undefined, resultRoute }))
  await settle()
  view.root.querySelector<HTMLElement>('.ui-job__action button')!.focus()
  job.value = row({ id: 'k', status: 'succeeded', result: { file: 1 } })
  await settle()
  expect(document.activeElement).toBe(button('openResult'))
  job.value = row({ id: 'k', status: 'cancelled' })
  await settle()
  expect(document.activeElement).toBe(view.root.querySelector('.ui-job'))
})

test('a lost connection says so in place of a time left that nobody knows any more', async () => {
  const id = ref('job-1')
  view = mount(JobProgress as Component, () => ({ id: id.value, target: live['jobs.item'], title: 'Price list' }))
  view.engine.context.insert('jobs', { ...view.engine.store.tables.jobs.find((job) => job.id === 'job-1')!, id: 'job-9', status: 'running', progress: 51, result: null, finishedAt: null, createdAt: ago(120) })
  id.value = 'job-9'
  await settle()
  const text = (): string => view!.root.querySelector('.ui-job__line')!.textContent!
  expect(text()).toContain('51%')
  view.engine.show('offline')
  view.engine.store.dropSockets()
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 4200))
  expect(text()).toMatch(/^Connection lost [34]s ago$/)
  expect(view.root.querySelector('[role=status]')!.textContent).toBe('Price list. Connection lost')
}, 8000)

test('rows of a list that end on the screen are told in one go, each once', async () => {
  const jobs = ref([row({ id: 'x' }), row({ id: 'y' }), row({ id: 'z' })])
  const title = ({ id }: JobLike): string => `Report ${id}`
  view = mount(defineComponent(() => () => h('div', [...jobs.value, jobs.value[0]!].map((job, index) => h(JobProgress as Component, { key: index, job, title, variant: 'inline' })))))
  await settle()
  jobs.value = [row({ id: 'x', status: 'failed', error: 'no' }), row({ id: 'y', status: 'succeeded' }), jobs.value[2]!]
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 260))
  expect(document.querySelector('body > .ui-visually-hidden[role=status]')!.textContent).toBe('Report x failed. Report y is ready.')
})

test('with the tray open, one that fails further down in its list is told, and stays there to be looked at', async () => {
  const globals = globalThis as Record<string, unknown>
  const { IntersectionObserver } = globals
  const seen = new Set(['Report 1'])
  const watched: [Element, (entries: unknown[]) => void][] = []
  const shows = (share: number): unknown[] => [{ intersectionRatio: share, rootBounds: null }]
  globals['IntersectionObserver'] = class {
    run: (entries: unknown[]) => void
    constructor(run: (entries: unknown[]) => void) { this.run = run }
    observe(element: Element): void { watched.push([element, this.run]); this.run(shows(seen.has(element.querySelector('.ui-job__name')?.textContent?.trim() ?? '') ? 1 : 0)) }
    disconnect(): void {}
  }
  try {
    toasts.splice(0)
    const jobs = ref([row({ id: '1' }), row({ id: '2' })])
    view = mount(JobTray as Component, () => ({ jobs: jobs.value, title: ({ id }: JobLike) => `Report ${id}` }))
    await settle()
    const trigger = (): HTMLButtonElement | null => view!.root.querySelector('button[aria-expanded]')
    trigger()!.click()
    await settle()
    jobs.value = [row({ id: '1', status: 'succeeded' }), row({ id: '2', status: 'failed' })]
    await settle()
    expect(toasts.map(({ message }) => message)).toEqual(['Report 2 failed'])
    const press = async (): Promise<void> => {
      await new Promise((resolve) => setTimeout(resolve, 2))
      trigger()!.click()
      await settle();
    }
    await press()
    expect([trigger()?.getAttribute('aria-expanded'), trigger()?.textContent?.trim()]).toEqual(['false', '1 finished'])
    await press()
    watched.filter(([element]) => element.textContent!.includes('Report 2')).at(-1)![1](shows(1))
    await settle()
    expect(trigger()?.textContent).toContain('1 finished')
    await press()
    // Nothing is new any more, and what failed can still be looked up.
    expect(trigger()!.textContent!.trim()).toBe('Background jobs')
    await press()
    expect(view.root.querySelector('.ui-job-tray')!.textContent).toContain('Report 2')
    jobs.value = []
    await press()
    expect(trigger()).toBeNull()
  } finally {
    globals['IntersectionObserver'] = IntersectionObserver
  }
})
