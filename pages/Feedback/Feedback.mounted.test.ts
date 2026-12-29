// The log of feedback mounted on the engine of the demo: what stands in which view, what a decision does to
// the list and to the table behind it, the way back, two people at once, the address, a phone. jsdom lays
// nothing out, so the width comes from here.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle, until } from '../../scripts/test/mount'
import { toasts } from '../../ui/Toast/toast'
import Toast from '../../ui/Toast/Toast.vue'
import { provideUndo } from '../../ui/undo'
import Feedback from './Feedback.vue'
import { useNewReports } from './useNewReports'

const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
let width = 1280
beforeEach(() => {
  localStorage.clear()
  width = 1280
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
afterEach(() => {
  Object.defineProperty(Element.prototype, 'clientWidth', own)
  toasts.splice(0)
})

const text = (element: Element | null | undefined): string => element?.textContent?.replace(/\s+/g, ' ').trim() ?? ''

async function open(url = '/feedback', before: (engine: ReturnType<typeof mount>['engine']) => void = () => undefined) {
  let router!: Router
  const ready = ref(false)
  const { root, engine } = mount(defineComponent({
    setup() {
      router = useRouter()
      provideUndo()
      return () => [ready.value ? h(Feedback as Component) : null, h(Toast as Component)]
    },
  }))
  before(engine)
  await router.push(url)
  ready.value = true
  await settle(10)
  const button = (label: string, within: ParentNode = document) => [...within.querySelectorAll<HTMLElement>('button, a')].find((each) => (each.getAttribute('aria-label') ?? text(each)) === label)
  return {
    root, engine, router, button,
    rows: () => [...root.querySelectorAll('.ui-item__title')].map((title) => text(title).slice(0, 24)),
    row: (id: string) => engine.context.get('feedback', id),
    current: () => root.querySelector<HTMLElement>('[data-feedback]')?.dataset['feedback'],
    said: () => text(root.querySelector('.said')),
    tabs: () => text(root.querySelector('.ui-page-header nav')),
    toast: () => text(document.querySelector('.ui-toast')),
    step: (status: string) => root.querySelector<HTMLElement>(`.ui-pane-foot [data-status="${status}"]`)!,
    async press(element: Element | undefined, init: MouseEventInit = {}) {
      if (!element) throw new Error('nothing to press')
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }))
      await settle(10)
    },
  }
}

test('what is new stands there, the latest first and open, with what came along', async () => {
  const { root, rows, tabs, current, said } = await open()
  expect(rows()).toHaveLength(5)
  expect(rows()[0]).toBe('Saving the address of Ho')
  expect(tabs()).toBe('New 5Planned 3Done 3Declined 1All 12')
  expect(current()).toBe('fbk-12')
  expect(said()).toStartWith('Saving the address of Hotel Kranichhof does nothing.')
  const pane = text(root.querySelector('[data-pane="main"]'))
  for (const part of ['Problem from', 'Chrome 156, Windows, 1440 x 820', '2.4.1', 'Blocks', 'PATCH /api/v1/customers/cus-001, 500', 'The connection was gone for 4 s']) expect(pane).toContain(part)
  expect(root.querySelector('.place')!.getAttribute('href')).toBe('https://roastery.example/customers/cus-001')
  expect(root.querySelector('.picture img')!.getAttribute('src')).toContain('page-customers')
})

test('a decision takes the report out of the view and goes on to the next one; Undo brings it back', async () => {
  const { rows, current, press, step, row, toast, button, tabs } = await open()
  await press(step('planned'))
  expect(row('fbk-12').status).toBe('planned')
  expect(rows()).toHaveLength(4)
  expect(current()).toBe('fbk-11')
  expect(tabs()).toStartWith('New 4Planned 4')
  expect(toast()).toContain('Planned: Saving the address of Hotel Kranichhof does nothing.')
  await press(button('Undo'))
  expect(row('fbk-12').status).toBe('new')
  expect(rows()).toHaveLength(5)
  expect(current()).toBe('fbk-12')
})

test('done asks for the version, offers the last one again, and a question needs none', async () => {
  const { current, press, step, row, button, root } = await open()
  const answer = async (version?: string) => {
    const field = document.querySelector<HTMLInputElement>('dialog[open] [name="doneIn"]')!
    const offered = field.value
    if (version !== undefined) { field.value = version; field.dispatchEvent(new Event('input', { bubbles: true })) }
    document.querySelector<HTMLFormElement>('dialog[open] form')!.requestSubmit()
    await settle(12)
    return offered
  }
  await press(step('done'))
  expect(row('fbk-12').status).toBe('new')
  await answer('2.4.2')
  expect(row('fbk-12')).toMatchObject({ status: 'done', doneIn: '2.4.2' })
  expect(current()).toBe('fbk-11')
  await press(step('done'))
  expect(document.querySelector('dialog[open]')).toBeNull()
  expect(row('fbk-11')).toMatchObject({ status: 'done', doneIn: '' })
  await press(step('done'))
  expect(await answer()).toBe('2.4.2')
  expect(row('fbk-10')).toMatchObject({ status: 'done', doneIn: '2.4.2' })
  await press([...root.querySelectorAll('.ui-page-header a')].find((tab) => text(tab).startsWith('Done')))
  expect(text(root.querySelector('[data-pane="main"]'))).toContain('Done in2.4.2')
  // Taken back to planned the version goes with it, and Undo knows it still.
  await press(step('planned'))
  expect(row('fbk-12')).toMatchObject({ status: 'planned', doneIn: '' })
  await press(button('Undo'))
  expect(row('fbk-12')).toMatchObject({ status: 'done', doneIn: '2.4.2' })
})

test('the second half of a double click decides nothing about the next one', async () => {
  const { press, step, row, rows } = await open()
  await press(step('planned'))
  await press(step('planned'), { detail: 2 })
  expect(row('fbk-11').status).toBe('new')
  expect(rows()).toHaveLength(4)
})

test('keys go from report to report and decide', async () => {
  const { current, row, root } = await open()
  key(document.body, 'j')
  await settle(10)
  await until(() => current() === 'fbk-11')
  key(document.body, 'x')
  await settle(12)
  expect(row('fbk-11').status).toBe('declined')
  await until(() => current() === 'fbk-10')
  key(document.body, '/')
  expect(document.activeElement).toBe(root.querySelector('[name="search"]'))
})

test('Undo writes over nobody: what somebody else has decided since stays', async () => {
  const { press, step, row, engine, button, toast } = await open()
  await press(step('planned'))
  engine.context.update('feedback', 'fbk-12', { status: 'declined' })
  await press(button('Undo'))
  expect(row('fbk-12').status).toBe('declined')
  expect(toast()).toContain('Somebody has changed this report since. It is declined now.')
})

test('a refused decision is said and the report stays where it was', async () => {
  const { press, step, row, rows, engine, toast } = await open()
  engine.context.update('users', engine.context.user, { role: 'member' })
  await press(step('planned'))
  await settle(10)
  expect(row('fbk-12').status).toBe('new')
  expect(rows()).toHaveLength(5)
  expect(toast()).toContain('Not changed: Saving the address of Hotel Kranichhof does nothing.')
})

test('planned stands by priority; another one moves it, and none is a choice too', async () => {
  const { root, rows, engine } = await open('/feedback?tab=planned')
  expect([...root.querySelectorAll('.ui-item-list h2')].map(text)).toEqual(['High1', 'Normal1', 'Low1'])
  expect(rows()[0]).toBe('On my phone the keyboard')
  await engine.fetch('/api/v1/feedback/fbk-06', { method: 'PATCH', body: JSON.stringify({ priority: 0 }) })
  await settle(12)
  expect([...root.querySelectorAll('.ui-item-list h2')].map(text)).toEqual(['High1', 'Normal1', 'Without a priority1'])
})

test('the note is saved where it stands', async () => {
  const { root, press, row, button } = await open()
  await press(button('Change Note', root) ?? root.querySelectorAll('[data-part="edit"]')[0])
  const field = root.querySelector<HTMLTextAreaElement>('textarea')!
  field.value = 'Ask Jonas.'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  key(field, 'Enter', { ctrlKey: true })
  await settle(12)
  expect(row('fbk-12').note).toBe('Ask Jonas.')
})

test('search and kind narrow every view and its count, and stand in the address', async () => {
  const { rows, tabs, root, router, press, button } = await open('/feedback?tab=all')
  expect(rows()).toHaveLength(12)
  const box = root.querySelector<HTMLInputElement>('[name="search"]')!
  box.value = 'phone'
  box.dispatchEvent(new Event('input', { bubbles: true }))
  await until(() => router.currentRoute.value.query['search'] === 'phone' && rows().length === 1)
  expect(tabs()).toBe('New 0Planned 1Done 0Declined 0All 1')
  await router.push('/feedback?tab=declined&search=phone&kind=idea')
  await settle(12)
  expect(rows()).toHaveLength(0)
  expect(text(root.querySelector('[data-pane="list"] .ui-empty-state'))).toContain('phone')
  await press(button('Show all', root))
  await until(() => rows().length === 1)
  expect(router.currentRoute.value.query).toEqual({ tab: 'declined' })
})

test('a link opens a report that its view does not hold, and says when it is gone', async () => {
  const { current, rows, root, router } = await open('/feedback?item=fbk-02')
  expect(current()).toBe('fbk-02')
  expect(rows()).toHaveLength(5)
  expect(text(root.querySelector('.ui-pane-head__subtitle'))).toEndWith('declined')
  await router.push('/feedback?item=fbk-99')
  await settle(12)
  expect(text(root.querySelector('[data-pane="main"]'))).toContain('This report is not there any more')
})

test('one that comes in while somebody reads does not take the place of what is open', async () => {
  const { engine, current, rows } = await open()
  await engine.fetch('/api/v1/feedback', { method: 'POST', body: JSON.stringify({ type: 'idea', text: 'Dark coffee, dark page.' }) })
  await settle(12)
  expect(rows()).toHaveLength(6)
  expect(rows()[0]).toBe('Dark coffee, dark page.')
  expect(current()).toBe('fbk-12')
})

test('more than fifty come in portions', async () => {
  const { rows, press, button } = await open('/feedback', (engine) => {
    const [first] = engine.store.tables.feedback
    for (let n = 0; n < 60; n++) engine.context.insert('feedback', { ...first!, id: `more-${n}`, text: `Report ${n}`, createdAt: new Date(Date.parse(first!.createdAt) - n * 60_000).toISOString() })
  })
  expect(rows()).toHaveLength(50)
  await press(button('Show 15 more'))
  expect(rows()).toHaveLength(65)
  expect(button('Show 15 more')).toBeUndefined()
})

test('the number in the menu is that of the new ones, and is asked for only where somebody may know it', async () => {
  const may = ref(false)
  let count!: ReturnType<typeof useNewReports>
  const { engine } = mount(defineComponent(() => {
    count = useNewReports(() => may.value)
    return () => null
  }))
  await settle(6)
  expect(count.value).toBeUndefined()
  may.value = true
  await settle(6)
  expect(count.value).toBe(5)
  await engine.fetch('/api/v1/feedback', { method: 'POST', body: JSON.stringify({ type: 'idea', text: 'One more.' }) })
  await settle(6)
  expect(count.value).toBe(6)
  may.value = false
  await settle(2)
  expect(count.value).toBeUndefined()
})

test('a report full of odd things breaks nothing', async () => {
  const { root, current } = await open('/feedback', (engine) => {
    engine.context.update('feedback', 'fbk-12', { environment: { url: 'javascript:alert(1)', userAgent: 5 }, entries: [null, 3, { kind: 'console', text: '<img src=x onerror=alert(1)>' }] as object[], screenshot: 'javascript:alert(1)' })
  })
  expect(current()).toBe('fbk-12')
  const pane = root.querySelector('[data-pane="main"]')!
  expect(text(pane)).toContain('<img src=x onerror=alert(1)>')
  expect(pane.querySelector('a[href^="javascript"], .said img, .picture')).toBeNull()
})

test('the last one done with leaves a page that says so, and before the first one it says where they come from', async () => {
  const { press, step, root, rows } = await open('/feedback?tab=planned&kind=idea')
  await press(step('declined'))
  expect(rows()).toHaveLength(0)
  expect(text(root.querySelector('[data-pane="main"]'))).toContain('No report is open')
  const first = await open('/feedback', (engine) => { for (const { id } of [...engine.store.tables.feedback]) engine.store.remove('feedback', id) })
  expect(text(first.root.querySelector('.ui-empty-state'))).toStartWith('No feedback yet')
  expect(first.root.querySelector('.ui-panes')).toBeNull()
})

test('who is not allowed to read it is told so', async () => {
  const { root } = await open('/feedback', (engine) => engine.context.update('users', engine.context.user, { role: 'member' }))
  expect(text(root.querySelector('.ui-page'))).toContain('Only administrators read the feedback')
})

test('on a phone nothing opens by itself; what is opened is a step, and a decision leads back to the list', async () => {
  width = 390
  const { root, router, press, current, step, row, rows } = await open()
  expect(current()).toBeUndefined()
  await press(root.querySelector('[data-row="fbk-11"] .ui-item__press')!)
  expect(router.currentRoute.value.query['item']).toBe('fbk-11')
  expect(current()).toBe('fbk-11')
  await press(step('planned'))
  await until(() => router.currentRoute.value.query['item'] === undefined)
  expect(row('fbk-11').status).toBe('planned')
  expect(rows()).toHaveLength(4)
})

test('whoever has left is named so in the row, and in the case the title asks for', async () => {
  const { root } = await open('/feedback', (engine) => engine.context.update('feedback', 'fbk-12', { createdBy: 'gone' }))
  expect(text(root.querySelector('.ui-item'))).toContain('Somebody who has left')
  expect(text(root.querySelector('[data-pane="main"] h2'))).toBe('Problem from somebody who has left')
})
