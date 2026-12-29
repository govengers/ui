// Activity mounted: the older ones behind one press, a new one that never moves a reader, the
// person's own at once, and a focus that goes on when its Button is gone.
import { beforeEach, expect, test } from 'bun:test'
import { nextTick, reactive, ref, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { isOwn, own } from '../../changed'
import Activity from './Activity.vue'
import type { ActivityEntry } from './activity'

// A call that a test before this one made still counts as the person's own doing for half a second.
beforeEach(async () => { while (isOwn()) await new Promise((resolve) => setTimeout(resolve, 50)) })

const start = Date.now() - 3 * 24 * 3_600_000
const entry = (n: number, more: Partial<ActivityEntry> = {}): ActivityEntry => ({ id: `e${n}`, at: new Date(start + n * 60_000).toISOString(), by: 'Bo Li', what: `did ${n}`, ...more })
const many = (n: number): ActivityEntry[] => Array.from({ length: n }, (_, index) => entry(index + 1))

const ids = (view: Mounted) => [...view.root.querySelectorAll<HTMLElement>('[data-entry]:not([inert])')].map((row) => row.dataset['entry'])
const button = (view: Mounted, text: string) => [...view.root.querySelectorAll('button')].find((each) => each.textContent?.includes(text))
const hover = (view: Mounted, type: string) => view.root.querySelector('.ui-activity')!.dispatchEvent(Object.assign(new Event(type), { pointerType: 'mouse' }))

function show(first: ActivityEntry[], props: Record<string, unknown> = {}) {
  const entries = ref(first)
  return { entries, view: mount(Activity as Component, () => ({ entries: entries.value, ...props })) }
}

test('the newest stand open, the others come with one press and the focus goes to the first of them', async () => {
  const { view } = show(many(12), { limit: 4 })
  await settle()
  expect(ids(view)).toEqual(['e9', 'e10', 'e11', 'e12'])
  button(view, 'Show 8 earlier entries')!.click()
  await settle()
  expect(ids(view)).toHaveLength(12)
  expect((document.activeElement as HTMLElement).dataset['entry']).toBe('e1')
  expect(button(view, 'earlier')).toBeUndefined()
})

test('one or two more are not worth a Button', async () => {
  const { view } = show(many(6), { limit: 4 })
  await settle()
  expect(ids(view)).toHaveLength(6)
})

test('older ones of the server are counted and asked for', async () => {
  let asked = 0
  const { view } = show(many(9), { limit: 4, older: 30, order: 'newest', onOlder: () => { asked += 1 } })
  await settle()
  button(view, 'Show 35 earlier entries')!.click()
  await settle()
  expect([ids(view).length, asked]).toEqual([9, 1])
  // Asked once: until they are here, the Button takes no second press.
  button(view, 'Show 30 earlier entries')!.click()
  expect(asked).toBe(1)
})

test('newest first: somebody else is let in at once while nobody reads, else on demand', async () => {
  const { view, entries } = show(many(3), { order: 'newest' })
  await settle()
  entries.value = [...entries.value, entry(4)]
  await settle()
  expect(ids(view)).toEqual(['e4', 'e3', 'e2', 'e1'])
  expect(view.root.querySelector('[role="status"]')?.textContent).toBe('Bo Li did 4')

  hover(view, 'pointerenter')
  entries.value = [...entries.value, entry(5), entry(6)]
  await settle()
  hover(view, 'pointerleave')
  entries.value = [...entries.value, entry(7)]
  await settle()
  expect(ids(view)[0]).toBe('e4')
  button(view, '3 new')!.click()
  await settle()
  expect(ids(view).slice(0, 4)).toEqual(['e7', 'e6', 'e5', 'e4'])
  expect((document.activeElement as HTMLElement).dataset['entry']).toBe('e7')
})

test('what waits is not seen yet, and nothing waits once the oldest stand first', async () => {
  const [seen, order] = [ref<string>(), ref('newest')]
  const entries = ref(many(3))
  const view = mount(Activity as Component, () => ({ entries: entries.value, order: order.value, 'onUpdate:seen': (at: string) => { seen.value = at } }))
  await settle()
  expect(seen.value).toBe(entry(3).at)
  hover(view, 'pointerenter')
  entries.value = [...entries.value, entry(4), entry(5)]
  await settle()
  expect([seen.value, ids(view)[0]]).toEqual([entry(3).at, 'e3'])
  order.value = 'oldest'
  await settle()
  expect([seen.value, ids(view)]).toEqual([entry(5).at, ['e1', 'e2', 'e3', 'e4', 'e5']])
})

test('a page may write into its entries: what is done is said, older ones that came end the wait', async () => {
  const entries = reactive([entry(3, { running: true, what: 'Running the tests', by: undefined }), entry(4)])
  const view = mount(Activity as Component, () => ({ entries, older: 5 }))
  await settle()
  const show = button(view, 'Show 5 earlier entries')!
  show.click()
  await settle()
  expect(show.getAttribute('aria-disabled')).toBe('true')
  entries.unshift(entry(1), entry(2))
  await settle()
  expect(show.getAttribute('aria-disabled')).toBeNull()
  Object.assign(entries[2]!, { running: false, what: 'Ran the tests', result: '218 passed' })
  await settle()
  expect(view.root.querySelector('[role="status"]')?.textContent).toBe('Ran the tests, 218 passed')
})

test('what lies below the screen, or in a tab nobody looks at, was not seen', async () => {
  const seen = ref<string>()
  const observers = new Map<Element, (entries: { isIntersecting: boolean }[]) => void>()
  const scope = globalThis as Record<string, unknown>
  scope['IntersectionObserver'] = class {
    private readonly tell: (entries: { isIntersecting: boolean }[]) => void
    constructor(tell: (entries: { isIntersecting: boolean }[]) => void) {
      this.tell = tell
    }
    observe(element: Element) { observers.set(element, this.tell) }
    disconnect() {}
  }
  try {
    const entries = ref(many(20))
    const view = mount(Activity as Component, () => ({ entries: entries.value, 'onUpdate:seen': (at: string) => { seen.value = at } }))
    await settle()
    expect(seen.value).toBeUndefined()
    const foot = [...view.root.querySelectorAll('.ui-activity__edge')].at(-1)!
    const look = (isIntersecting: boolean) => observers.get(foot)!([{ isIntersecting }])
    look(true)
    await settle()
    expect(seen.value).toBe(entry(20).at)
    let state = 'hidden'
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
    document.dispatchEvent(new Event('visibilitychange'))
    entries.value = [...entries.value, entry(21)]
    await settle()
    expect(seen.value).toBe(entry(20).at)
    state = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    look(true)
    await settle()
    expect(seen.value).toBe(entry(21).at)
    // It came below everything that was read, and pushed the end of the list off the screen.
    entries.value = [...entries.value, entry(22)]
    await settle()
    look(false)
    await settle()
    expect(seen.value).toBe(entry(21).at)
    look(true)
    await settle()
    expect(seen.value).toBe(entry(22).at)
    view.unmount()
  } finally {
    delete scope['IntersectionObserver']
    delete (document as unknown as Record<string, unknown>)['visibilityState']
  }
})

test('one that comes late for a time that is folded away is there when it is let in', async () => {
  const { view, entries } = show(many(10), { limit: 4, order: 'newest' })
  await settle()
  hover(view, 'pointerenter')
  entries.value = [...entries.value, { ...entry(6), id: 'late', at: new Date(Date.parse(entry(6).at) + 30_000).toISOString() }]
  await settle()
  expect(ids(view)).toEqual(['e10', 'e9', 'e8', 'e7'])
  button(view, '1 new')!.click()
  await settle()
  expect(ids(view)).toEqual(['e10', 'e9', 'e8', 'e7', 'late'])
  expect((document.activeElement as HTMLElement).dataset['entry']).toBe('late')
})

test("a colleague's entry that comes together with the reader's own is said", async () => {
  const { view, entries } = show(many(3), { order: 'newest', me: 'Ruth Zellmer' })
  await settle()
  own(() => { entries.value = [...entries.value, entry(4), entry(5, { by: 'Ruth Zellmer' })] })
  await settle()
  expect(view.root.querySelector('[role="status"]')?.textContent).toBe('Bo Li did 4')
})

test("the person's own word is never kept back, and what waited comes with it", async () => {
  const { view, entries } = show(many(3), { order: 'newest' })
  await settle()
  hover(view, 'pointerenter')
  entries.value = [...entries.value, entry(4)]
  await settle()
  own(() => { entries.value = [...entries.value, entry(5, { by: 'Ruth Zellmer', what: undefined, text: 'I look at it.' })] })
  await settle()
  expect(ids(view).slice(0, 3)).toEqual(['e5', 'e4', 'e3'])
})

test("with the reader's name, a colleague's entry waits also while a call of one's own is on its way", async () => {
  const { view, entries } = show(many(3), { order: 'newest', me: 'Ruth Zellmer' })
  await settle()
  hover(view, 'pointerenter')
  own(() => { entries.value = [...entries.value, entry(4)] })
  await settle()
  expect(ids(view)[0]).toBe('e3')
  expect(button(view, '1 new')?.getAttribute('aria-label')).toBe('1 new entry')
  own(() => { entries.value = [...entries.value, entry(5, { by: 'Ruth Zellmer' })] })
  await settle()
  expect(ids(view).slice(0, 2)).toEqual(['e5', 'e4'])
})

test('what was running and is done is said once, with what came of it; a day alone has no time', async () => {
  const { view, entries } = show([entry(1, { at: '2027-01-12' }), entry(2, { by: undefined, what: 'Running the tests', running: true })])
  await settle()
  expect(view.root.querySelector('[data-entry="e1"] time')?.textContent).toBe('')
  entries.value = [entries.value[0]!, entry(2, { by: undefined, what: 'Ran the tests', result: '218 passed' })]
  await settle()
  expect(view.root.querySelector('[role="status"]')?.textContent).toBe('Ran the tests, 218 passed')
})

test('another record starts over; a deleted entry does not unfold the rest', async () => {
  const { view, entries } = show(many(12), { limit: 4 })
  await settle()
  entries.value = entries.value.filter(({ id }) => id !== 'e9')
  await settle()
  expect(ids(view)).toEqual(['e10', 'e11', 'e12'])
  hover(view, 'pointerenter')
  entries.value = many(3).map((each) => ({ ...each, id: `other-${each.id}` }))
  await settle()
  expect(ids(view)).toEqual(['other-e1', 'other-e2', 'other-e3'])
})

test('an entry says what it was and what it is, where it points and what is behind it', async () => {
  const { view } = show([
    entry(1, { what: 'moved {object}', object: { label: 'PO-7731', to: '/orders/7731' }, changes: [{ field: 'Delivery', from: 'Thursday', to: 'Friday' }] }),
    entry(2, { at: new Date(Date.now() - 65_000).toISOString(), by: undefined, what: 'Running the tests', running: true, result: '131 of 218', detail: { label: 'Show the log', text: 'ok 1\nok 2' } }),
  ])
  await settle()
  const [first, second] = [...view.root.querySelectorAll<HTMLElement>('[data-entry]')]
  expect(first!.querySelector('a')?.getAttribute('href')).toBe('/orders/7731')
  expect([first!.querySelector('del')?.textContent, first!.querySelector('ins')?.textContent]).toEqual(['from Thursday', 'to Friday'])
  expect(second!.querySelector('time')?.textContent).toBe('1m 05s')
  expect(second!.querySelector('details pre')?.textContent).toBe('ok 1\nok 2')
})

test('a failed read says so and is not drawn as empty; after Retry the focus is in the list', async () => {
  const failed = ref(true)
  const view = mount(Activity as Component, () => ({ entries: failed.value ? [] : many(2), error: failed.value ? 'The history could not be read.' : undefined, onRetry: () => { failed.value = false } }))
  await settle()
  expect(view.root.textContent).toContain('The history could not be read.')
  expect(view.root.textContent).not.toContain('will appear here')
  button(view, 'Retry')!.focus()
  button(view, 'Retry')!.click()
  await settle()
  expect((document.activeElement as HTMLElement).dataset['entry']).toBe('e1')
})

test('older ones of the server: the Button turns until they are here, then the focus goes to the first of them', async () => {
  const [older, entries] = [ref(2), ref([entry(3), entry(4)])]
  const view = mount(Activity as Component, () => ({ entries: entries.value, older: older.value }))
  await settle()
  const show = button(view, 'Show 2 earlier entries')!
  show.focus()
  show.click()
  await settle()
  expect(show.getAttribute('aria-disabled')).toBe('true')
  entries.value = [entry(1), entry(2), ...entries.value]
  older.value = 0
  await settle()
  expect(button(view, 'earlier')).toBeUndefined()
  expect((document.activeElement as HTMLElement).dataset['entry']).toBe('e1')
})

test('older ones that did not come: the Button can be pressed again', async () => {
  const error = ref<string>()
  const view = mount(Activity as Component, () => ({ entries: many(2), older: 5, error: error.value }))
  await settle()
  button(view, 'earlier')!.click()
  await settle()
  error.value = 'The older entries could not be read.'
  await settle()
  expect(button(view, 'earlier')!.getAttribute('aria-disabled')).toBeNull()
})

const lines = (view: Mounted) => [...view.root.querySelectorAll<HTMLElement>('ol > li:not([inert])')].map((row) => row.dataset['entry'] ?? 'visit')

test('a line shows where one was last here, and all that is newer stands open; what comes now does not move it', async () => {
  const { view, entries } = show(many(12), { limit: 4, seen: entry(6).at })
  await settle()
  expect(lines(view)).toEqual(['visit', 'e7', 'e8', 'e9', 'e10', 'e11', 'e12'])
  expect(view.root.querySelector('.ui-activity__visit')?.textContent).toStartWith('You were last here ')
  button(view, 'Show 6 earlier entries')!.click()
  await settle()
  expect(lines(view).slice(4, 8)).toEqual(['e5', 'e6', 'visit', 'e7'])
  entries.value = [...entries.value, entry(13)]
  await settle()
  expect(lines(view).filter((line) => line === 'visit')).toHaveLength(1)
  // Said before the first of the new ones, and only here now: it is new, too.
  entries.value = [...entries.value, { ...entry(6), id: 'late', at: new Date(Date.parse(entry(6).at) + 30_000).toISOString() }]
  await settle()
  expect(lines(view).slice(5, 9)).toEqual(['e6', 'visit', 'late', 'e7'])
  expect(view.root.querySelector('[role="status"]')?.textContent).toBe('Bo Li did 6')
})

test('newest first the line stands under what is new; without anything new, or on the first visit, there is none', async () => {
  const { view } = show(many(4), { order: 'newest', seen: entry(2).at })
  await settle()
  expect(lines(view)).toEqual(['e4', 'e3', 'visit', 'e2', 'e1'])
  // All that is new, more than the limit: the line under it is no reason to look for it behind the Button.
  const more = show(many(12), { order: 'newest', limit: 4, seen: entry(6).at })
  await settle()
  expect(lines(more.view)).toEqual(['e12', 'e11', 'e10', 'e9', 'e8', 'e7', 'visit', 'e6'])
  // All of it is new: all of it stands open, and there is nothing to part it from.
  const all = show(many(12), { limit: 4, seen: entry(0).at })
  await settle()
  expect(lines(all.view)).toHaveLength(12)
  for (const seen of [entry(4).at, entry(0).at, undefined]) {
    const other = show(many(4), { seen })
    await settle()
    expect(lines(other.view)).not.toContain('visit')
  }
})

test('the time ends every row at one edge, also beside a Button', async () => {
  const css = await Bun.file(new URL('ActivityRow.vue', import.meta.url)).text()
  expect(css).toMatch(/\n\.ui-activity-row__time \{ order: 1;/)
})

test('the first one of a day comes in with the name of its day, after the older ones have made room; another record is simply there', async () => {
  const { view, entries } = show(many(2), { order: 'newest' })
  const days = () => [...view.root.querySelectorAll<HTMLElement>('.ui-activity__day')].map((day) => [day.querySelector('[data-entry]')?.getAttribute('data-entry'), day.classList.contains('ui-list-enter-active'), 'follows' in day.dataset])
  await settle()
  expect(days()).toEqual([['e2', false, false]])
  entries.value = [...entries.value, entry(3, { at: new Date().toISOString() })]
  await nextTick()
  expect(days()).toEqual([['e3', true, true], ['e2', false, false]])
  // Its way in is over a frame or two later.
  await new Promise((resolve) => setTimeout(resolve, 60))
  // The next one of that day comes in alone.
  entries.value = [...entries.value, entry(4, { at: new Date().toISOString() })]
  await nextTick()
  expect(days()).toEqual([['e4', false, false], ['e2', false, false]])
  const row = (id: string) => view.root.querySelector<HTMLElement>(`[data-entry="${id}"]`)!
  expect(['e4', 'e3'].map((id) => [row(id).classList.contains('ui-list-enter-active'), 'follows' in row(id).dataset])).toEqual([[true, true], [false, false]])
  await settle()
  entries.value = [entry(8), entry(9, { at: new Date().toISOString() })]
  await nextTick()
  expect(days()).toEqual([['e9', false, false], ['e8', false, false]])
})

test('below the last one a new one waits for nobody', async () => {
  const { view, entries } = show(many(2))
  await settle()
  entries.value = [...entries.value, entry(3)]
  await nextTick()
  expect(view.root.querySelector<HTMLElement>('[data-entry="e3"]')!.dataset['follows']).toBeUndefined()
})
