// What an answer shows and says, in the dock (D69, D110): its text, its work, its plan, its sources.
import { expect, jest, test } from 'bun:test'
import { h, nextTick, type Component } from 'vue'
import { calls, live, type Message } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import AgentAnswer from './AgentAnswer.vue'
import AgentDock from './AgentDock.vue'
import AgentPlan from './AgentPlan.vue'

usePopovers()

async function mountDock(more: Record<string, unknown> = {}) {
  const view = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, stepsOf: (message: Message) => message.steps, ...more }))
  await settle()
  return view
}
const reply = async (view: Mounted, more: Partial<Message>) => {
  view.engine.store.insert('conversation', { id: 'msg-3', role: 'agent', text: '', createdAt: new Date().toISOString(), ...more })
  await settle()
  return row(view)!
}
const push = async (view: Mounted, more: Partial<Message>, id = 'msg-3') => {
  view.engine.store.update('conversation', id, more)
  await settle()
}
const row = (view: Mounted, id = 'msg-3') => view.root.querySelector<HTMLElement>(`[data-message="${id}"]`)
const button = (view: Mounted, name: string) => [...view.root.querySelectorAll<HTMLButtonElement>('.ui-agent-plan button')].find(one => one.textContent?.trim() === name)
const thinking = (view: Mounted) => view.root.querySelector('.ui-agent-dock__thinking')?.textContent
/** All that was said, by the dock itself and by its list, in its order. */
function listen(view: Mounted): string[] {
  const heard: string[] = []
  for (const region of view.root.querySelectorAll('[aria-live="polite"]')) {
    new MutationObserver(() => { if (region.textContent) heard.push(region.textContent) }).observe(region, { childList: true, characterData: true, subtree: true })
  }
  return heard
}

test('an agent answers in markdown, a person asks in plain text, and raw HTML stays text', async () => {
  const view = await mountDock()
  const answer = await reply(view, { text: '**Two** customers <img src=x onerror=alert(1)>' })
  expect(answer.querySelector('strong')?.textContent).toBe('Two')
  expect(answer.querySelector('img')).toBeNull()
  expect(answer.textContent).toContain('<img src=x onerror=alert(1)>')
  view.engine.store.insert('conversation', { id: 'msg-4', role: 'user', text: '**mine**', createdAt: new Date().toISOString() })
  await settle()
  expect(row(view, 'msg-4')?.textContent).toContain('**mine**')
})

test('a plain press on a link into the app navigates; every other press stays the browser\'s', async () => {
  const paths: string[] = []
  const view = await mountDock({ onNavigate: (path: string) => paths.push(path) })
  const answer = await reply(view, { text: '[Bar Centrale](/customers/cus-1?tab=orders#top) [export](/api/v1/customers/export) [docs](https://docs.example/a)' })
  const [customer, file, docs] = [...answer.querySelectorAll('a')]
  const pressed = (link: HTMLAnchorElement | undefined, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
    // The browser's own navigation must not run in jsdom, so the dock's answer is read before it.
    let handled = false
    view.root.addEventListener('click', () => { handled = event.defaultPrevented; event.preventDefault() }, { once: true })
    link?.dispatchEvent(event)
    return handled
  }
  for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) expect(pressed(customer, init)).toBe(false)
  expect(pressed(file)).toBe(false)
  expect(pressed(docs)).toBe(false)
  expect(paths).toEqual([])
  expect(pressed(customer)).toBe(true)
  expect(paths).toEqual(['/customers/cus-1?tab=orders#top'])
})

test('a run that has not written yet is no row but one line, Thinking, said once', async () => {
  const view = await mountDock()
  const heard = listen(view)
  view.engine.store.insert('conversation', { id: 'q', role: 'user', text: 'Which ones?', createdAt: new Date().toISOString() })
  await settle()
  expect(thinking(view)).toContain('Thinking')
  await reply(view, { streaming: true })
  expect(row(view)).toBeNull()
  expect(thinking(view)).toContain('Thinking')
  for (const text of ['**Two**', '**Two** customers', '**Two** customers:\n\n- Bar']) await push(view, { text })
  expect(thinking(view)).toBeUndefined()
  expect(heard).toEqual(['Thinking'])
  await push(view, { text: '**Two** customers:\n\n- Bar Centrale\n- Hostel Gleis 4', streaming: false })
  expect(heard).toEqual(['Thinking', 'Two customers: Bar Centrale Hostel Gleis 4'])
  await push(view, { text: 'edited' }, 'msg-1')
  expect(heard).toHaveLength(2)
})

test('the steps of a working agent stand in for Thinking, are said one by one and open when one fails', async () => {
  const view = await mountDock()
  const heard = listen(view)
  const first = { id: '1', label: 'Searched customers', doing: 'Searching customers', status: 'running' as const }
  const began = Date.now()
  await reply(view, { streaming: true, steps: [first], createdAt: new Date(began).toISOString() })
  const details = () => view.root.querySelector<HTMLDetailsElement>('.ui-agent-steps details, details.ui-agent-steps')
  const line = () => details()?.querySelector('summary')?.textContent?.trim()
  expect(line()).toBe('Searching customers')
  expect(thinking(view)).toBeUndefined()
  expect(details()?.open).toBe(false)
  const done = { ...first, status: 'done' as const, detail: '3 found' }
  await push(view, { steps: [done] }) // between two steps
  expect(line()).toBe('1 step')
  expect(thinking(view)).toContain('Thinking')
  await push(view, { steps: [done, { id: '2', label: 'Asked billing', doing: 'Asking billing', status: 'running' }] })
  await push(view, { steps: [done, { id: '2', label: 'Asked billing', status: 'failed', detail: 'No answer' }], text: 'Three.', streaming: false, endedAt: new Date(began + 9000).toISOString() })
  expect(line()).toBe('Worked for 9s, 2 steps, 1 failed')
  expect(details()?.open).toBe(true)
  expect(heard).toEqual(['Searching customers', 'Asking billing', 'Three.'])
})

test('steps the person closed stay closed when one fails', async () => {
  const view = await mountDock()
  const answer = await reply(view, { streaming: true, steps: [{ id: '1', label: 'Searching', status: 'running' }] })
  const summary = answer.querySelector('summary')
  summary?.click()
  await settle()
  expect(answer.querySelector('details')?.open).toBe(true)
  summary?.click()
  await settle()
  await push(view, { steps: [{ id: '1', label: 'Searching', status: 'failed' }] })
  expect(summary?.textContent).toContain('1 failed')
  expect(answer.querySelector('details')?.open).toBe(false)
})

test('the numbers in an answer open what it rests on, and only while it is written there is no list', async () => {
  const opened: string[] = []
  const view = await mountDock({ sourcesOf: () => [{ title: 'Terms of payment', quote: 'Due after 10 days.' }], onSource: (source: { title: string }, message: Message) => opened.push(`${message.id} ${source.title}`) })
  const answer = await reply(view, { text: 'After 10 days [1].', streaming: true })
  expect(answer.querySelector('.ui-citation-mark')?.getAttribute('aria-label')).toContain('Terms of payment')
  expect(answer.textContent).not.toContain('1 source')
  await push(view, { streaming: false })
  expect(answer.textContent).toContain('1 source')
  answer.querySelector<HTMLButtonElement>('.ui-citation-text__source')?.click() // the passage first, then the way to it
  await settle()
  ;[...answer.querySelectorAll('button')].find((one) => one.textContent?.trim() === 'Open')?.click()
  expect(opened).toEqual(['msg-3 Terms of payment'])
})

test('sources that come with the end of an answer do not draw its text anew', async () => {
  const sources: { title: string }[] = []
  const view = await mountDock({ sourcesOf: () => sources.slice() })
  const answer = await reply(view, { text: 'Due after 10 days [1].\n\nThat is', streaming: true })
  const first = answer.querySelector('.ui-markdown p')
  sources.push({ title: 'Terms of payment' })
  await push(view, { text: 'Due after 10 days [1].\n\nThat is all.', streaming: false })
  expect(first?.isConnected).toBe(true)
  expect(first?.querySelector('.ui-citation-mark')).not.toBeNull()
})

const plan = (selectors: string[]) => ({ goal: 'Create Globex', steps: selectors.map((selector, index) => ({ kind: 'spotlight' as const, target: { selector }, say: ['Opening the form', 'Filling it in'][index]! })) })
/** Lets the cursor walk: its waits run on the fake clock. */
async function walk(milliseconds: number): Promise<void> {
  for (let waited = 0; waited < milliseconds; waited += 100) {
    jest.advanceTimersByTime(100)
    for (let round = 0; round < 5; round++) await Promise.resolve()
  }
}

test('a plan says what Do it does, where it stands, and takes no second press; closing the dock says that it ended', async () => {
  const running: boolean[] = []
  // An app may build the plan from the row on every read: a new object each time.
  const view = await mountDock({ planOf: (message: Message) => (message.id === 'msg-2' ? plan(['textarea', 'textarea']) : undefined), onRunning: (now: boolean) => running.push(now) })
  const states = () => [...view.root.querySelectorAll<HTMLElement>('.ui-agent-plan li')].map(step => step.dataset['state'])
  expect(view.root.querySelector('.ui-agent-plan summary')?.textContent?.trim()).toBe('Create Globex, 2 steps')
  jest.useFakeTimers()
  button(view, 'Do it')?.click()
  await nextTick()
  expect(view.root.querySelector('.ui-agent-plan__state')?.textContent?.trim()).toBe('Step 1 of 2: Opening the form')
  expect(button(view, 'Do it')).toBeUndefined()
  await walk(2000)
  jest.useRealTimers()
  await push(view, { text: 'edited' }, 'msg-1') // the plan is another object now
  expect(view.root.querySelector('.ui-agent-plan__state')?.textContent?.trim()).toBe('Step 2 of 2: Filling it in')
  expect(states()[0]).toBe('done')
  expect(running).toEqual([true])
  view.unmount()
  expect(running).toEqual([true, false])
})

test('a plan somebody took over says where it stopped and goes on from there', async () => {
  const view = await mountDock({ planOf: (message: Message) => (message.id === 'msg-2' ? plan(['textarea', 'textarea']) : undefined) })
  const state = () => view.root.querySelector<HTMLElement>('.ui-agent-plan__state')
  jest.useFakeTimers()
  button(view, 'Do it')?.focus()
  button(view, 'Do it')?.click()
  await walk(2000)
  expect(document.activeElement).toBe(button(view, 'Take over')!) // what stands in the place of the Button that went
  button(view, 'Take over')?.click()
  await walk(3000)
  expect(document.activeElement).toBe(button(view, 'Continue')!)
  expect(state()?.dataset['state']).toBe('stopped')
  expect(state()?.textContent?.trim()).toBe('Stopped at step 2 of 2')
  expect(button(view, 'From the start')).toBeDefined()
  button(view, 'Continue')?.click()
  await walk(100)
  expect(state()?.textContent?.trim()).toBe('Step 2 of 2: Filling it in')
  await walk(5000)
  jest.useRealTimers()
  await settle()
  expect(state()?.textContent?.trim()).toBe('Done, 2 steps')
})

test('a step that waits for the person says so and turns nothing', async () => {
  const asking = { goal: 'Create Globex', steps: [{ kind: 'pause' as const, target: { selector: 'textarea' }, say: 'Have a look' }, { kind: 'spotlight' as const, target: { selector: 'textarea' }, say: 'Going on' }] }
  const view = await mountDock({ planOf: (message: Message) => (message.id === 'msg-2' ? asking : undefined) })
  const row = () => view.root.querySelector('.ui-agent-plan__row')
  button(view, 'Do it')?.click()
  // Only once the pointer is there.
  for (let tries = 0; tries < 40 && !row()?.textContent?.includes('your turn'); tries += 1) await new Promise(resolve => setTimeout(resolve, 50))
  expect(row()?.querySelector('.ui-agent-plan__state')?.textContent?.trim()).toEndWith('Step 1 of 2: your turn')
  expect(row()?.querySelector('[data-busy]')).toBeNull()
})

test('a step that finds nothing on the page is named, with Retry', async () => {
  const view = await mountDock({ planOf: (message: Message) => (message.id === 'msg-2' ? plan(['textarea', '#nowhere']) : undefined) })
  jest.useFakeTimers()
  button(view, 'Do it')?.click()
  await walk(20_000)
  jest.useRealTimers()
  await settle()
  expect(view.root.querySelector('.ui-agent-plan__state')?.textContent?.trim()).toBe('Step 2 of 2 did not go through: Filling it in The assistant could not find the next step on this page.')
  expect(view.root.querySelector('.ui-agent-plan summary')?.textContent?.trim()).toBe('Create Globex, 2 steps') // how it went stands below, once
  expect(button(view, 'Retry')).toBeDefined()
})

test('a text that comes in lumps is shown bit by bit, whole at its end, and at once where somebody else began it', async () => {
  const view = await mountDock()
  const answer = await reply(view, { text: 'Two', streaming: true })
  const shown = () => answer.querySelector('.ui-markdown')?.textContent?.trim()
  expect(shown()).toBe('Two')
  const whole = `Two customers are on hold: ${'Bar Centrale and Hostel Gleis 4. '.repeat(20)}`
  view.engine.store.update('conversation', 'msg-3', { text: whole })
  await settle(2)
  expect(whole.startsWith(shown()!)).toBe(true)
  expect(shown()!.length).toBeLessThan(whole.trim().length)
  await new Promise(resolve => setTimeout(resolve, 100))
  const later = shown()!.length
  expect(later).toBeGreaterThan(3)
  await push(view, { streaming: false })
  expect(shown()).toBe(whole.trim())
})

test('a text that broke off says that it is not complete', async () => {
  const view = await mountDock()
  const answer = await reply(view, { text: 'There are three open', error: 'The connection was lost.' })
  expect(answer.querySelector('.ui-agent-answer__cut')?.textContent?.trim()).toBe('The connection was lost. The answer is not complete.')
  expect(answer.querySelector('[data-broken]')).toBeTruthy()
  await push(view, { text: '' })
  expect(answer.querySelector('.ui-agent-answer__cut')?.textContent?.trim()).toBe('The connection was lost.')
})

test('the steps of a plan that runs say which one runs, under the line of what it is for', async () => {
  const plan = { goal: 'Create the customer Bar Lumen', steps: [{ kind: 'navigate' as const, path: '/a', say: 'Opening the list' }, { kind: 'navigate' as const, path: '/b', say: 'Opening the form' }] }
  const view = mount(AgentPlan as Component, () => ({ plan, run: { id: 'm', plan, way: 'do', index: 1, state: 'running' } }))
  await settle()
  expect(view.root.querySelector('summary')?.textContent).toContain('Create the customer Bar Lumen, 2 steps')
  expect([...view.root.querySelectorAll('li')].map((one) => [one.dataset['state'], one.getAttribute('aria-current')])).toEqual([['done', null], ['running', 'step']])
})

test('a link is the browser\'s where the page does not listen', async () => {
  const view = await mountDock()
  const answer = await reply(view, { text: '[Bar Centrale](/customers/cus-1)' })
  let handled = true
  view.root.addEventListener('click', (event) => { handled = event.defaultPrevented; event.preventDefault() }, { once: true })
  answer.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  expect(handled).toBe(false)
})

test('what broke off is not copied later, and is not tried again while it asks for a yes', async () => {
  const retry = { ...calls.decideWrites, name: 'retryAnswer' }
  const view = await mountDock({ retry, approvalOf: (message: Message) => message.approval })
  const labels = () => [...row(view)!.querySelectorAll('button')].map((one) => one.getAttribute('aria-label') ?? one.textContent?.trim())
  await reply(view, { text: 'Three', error: 'The model did not answer in time.' })
  expect(labels()).toContain('Retry')
  await push(view, { approval: { status: 'pending', writes: [{ title: 'Delete order 1042', danger: true }] } })
  expect(labels()).not.toContain('Retry')
  view.engine.store.insert('conversation', { id: 'q', role: 'user', text: 'Forget it', createdAt: new Date(Date.now() + 1000).toISOString() })
  await settle()
  expect(labels()).not.toContain('Copy the answer')
})

test('a plan that only goes to a page has nothing to show on it', async () => {
  const goes = { goal: 'Open the orders', steps: [{ kind: 'navigate' as const, path: '/orders', say: 'Opening the orders' }] }
  const view = await mountDock({ planOf: (message: Message) => (message.id === 'msg-2' ? goes : undefined) })
  expect([button(view, 'Show me'), button(view, 'Do it')?.disabled]).toEqual([undefined, false])
})

test('what an answer brought about stands under its words and over its foot', async () => {
  const view = mount(AgentAnswer as Component, () => ({ newest: true, message: { id: 'a', role: 'agent', text: 'The list is ready.', createdAt: '2027-01-19T08:00:00Z' } }), { default: () => h('p', { id: 'made' }, 'The list') })
  await settle()
  expect([...view.root.querySelector('.ui-agent-answer')!.children].map((part) => part.id || part.className)).toEqual(['ui-agent-answer__text', 'made', 'ui-agent-answer__foot'])
})

test('a stopped answer says that it is not all of it, can be tried again and is not copied; stopped before a word it says nothing', async () => {
  const view = await mountDock({ retry: { ...calls.decideWrites, name: 'retryAnswer' } })
  const answer = await reply(view, { text: 'Three of them', stopped: true })
  expect(answer.querySelector('.ui-agent-answer__cut')?.textContent?.trim()).toBe('Stopped. The answer is not complete.Retry')
  expect(answer.querySelector('.ui-agent-answer__cut')?.hasAttribute('data-failed')).toBe(false)
  expect(answer.querySelector('.ui-agent-answer__foot')).toBeNull()
  await push(view, { text: 'Three of them:\n\n| Order | Cust' })
  expect(answer.querySelector('.ui-markdown')?.textContent?.trim()).toBe('Three of them:') // no half table
  expect(answer.querySelector('[aria-busy]')).toBeNull()
  view.engine.store.insert('conversation', { id: 'q', role: 'user', text: 'Never mind', createdAt: new Date(Date.now() + 1000).toISOString() })
  await settle()
  expect(row(view)!.querySelector('[aria-label="Copy the answer"]')).toBeNull()
  await push(view, { text: '' })
  expect(row(view)?.querySelector('.ui-agent-answer__cut') ?? null).toBeNull()
})

test('an answer is copied with what the numbers in it stand for, and only those', async () => {
  const copied: string[] = []
  const clipboard = navigator.clipboard
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { copied.push(text) } } })
  const sources = [{ title: 'Orders', place: 'Status open', href: '/orders?status=open' }, { title: 'Not cited' }, { title: 'Odd', href: 'http://[' }]
  const view = await mountDock({ sourcesOf: (message: Message) => (message.id === 'msg-3' ? sources : undefined) })
  const answer = await reply(view, { text: 'Eight are open [1], one is odd [3].' })
  answer.querySelector<HTMLButtonElement>('[aria-label="Copy the answer"]')!.click()
  await settle()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard })
  expect(copied).toEqual([`Eight are open [1], one is odd [3].\n\n[1] Orders, Status open, ${new URL('/orders?status=open', location.href).href}\n[3] Odd, http://[`])
})
