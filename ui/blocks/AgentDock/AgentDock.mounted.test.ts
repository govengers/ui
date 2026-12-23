// AgentDock mounted (D69, D98): with a cancel call Stop stands in for Send while the agent
// answers, Enter sends nothing until the answer ended, and the log follows new text only from its
// bottom. jsdom does not scroll and has no ResizeObserver: the scroll tests give the log its
// metrics by hand and report size changes through the harness's stand-in.
import { afterEach, expect, jest, spyOn, test } from 'bun:test'
import { nextTick, type Component } from 'vue'
import { ApiError, mutation, type LiveConnection, type NoParameters } from '../../../demo/src/api/runtime'
import { calls, live, type Message } from '../../../demo/src/fake/api'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { TestResizeObserver } from '../../../scripts/test/resize'
import AgentDock from './AgentDock.vue'

// The fake engine has no call that stops an answer; answerCancel answers it in the test.
const cancelAnswer = mutation<NoParameters, undefined, unknown>({ name: 'cancelAnswer', method: 'POST', path: '/conversation/cancel', pathParameters: [], body: false, content: false })

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

async function mountDock(withCancel: boolean): Promise<Mounted> {
  const mounted = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, ...(withCancel ? { cancel: cancelAnswer } : {}) }))
  view = mounted
  await settle()
  return mounted
}

/** The composer's one button: Send, or Stop while the agent answers. */
const action = (mounted: Mounted) => mounted.root.querySelector<HTMLButtonElement>('.ui-agent-dock__composer button')
const composer = (mounted: Mounted) => mounted.root.querySelector('textarea') as HTMLTextAreaElement
const sent = (mounted: Mounted, text: string) => mounted.engine.store.tables.conversation.some(message => message.role === 'user' && message.text === text)

function write(mounted: Mounted, text: string): void {
  composer(mounted).value = text
  composer(mounted).dispatchEvent(new Event('input', { bubbles: true }))
}

/** An agent message, newest of the thread; `streaming` while it is still being written. */
function reply(mounted: Mounted, id: string, streaming: boolean): void {
  const row: Message = { id, role: 'agent', text: 'Half an answer', createdAt: new Date().toISOString(), streaming }
  mounted.engine.store.insert('conversation', row)
}

function finish(mounted: Mounted, id: string): void {
  const end = { text: 'The whole answer', streaming: false }
  mounted.engine.store.update('conversation', id, end)
}

/** A click as a pointer makes it (`detail` 1) or as the keyboard does (0). */
function press(button: HTMLButtonElement | null, detail = 1): void {
  button?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
}

/** The cancel call answers with `answer` instead of reaching the engine; returns the names dispatched. */
function answerCancel(mounted: Mounted, answer: () => Promise<unknown>): string[] {
  const dispatched: string[] = []
  const connection = mounted.pair.value.connection
  const call = connection.call.bind(connection)
  connection.call = (async (target, parameters, body, options) => {
    if (target.name !== cancelAnswer.name) return call(target, parameters, body, options)
    dispatched.push(target.name)
    return answer()
  }) as LiveConnection['call']
  return dispatched
}

test('Stop stands in for Send while an answer streams, and only with a cancel call', async () => {
  const dock = await mountDock(true)
  expect(action(dock)?.dataset['action']).toBe('sendMessage')
  reply(dock, 'msg-3', true)
  await settle()
  expect(action(dock)?.dataset['action']).toBe('cancelAnswer')
  expect(action(dock)?.getAttribute('aria-label')).toBe('Stop')
  expect(action(dock)?.type).toBe('button')
  finish(dock, 'msg-3')
  await settle()
  expect(action(dock)?.dataset['action']).toBe('sendMessage')
  expect(action(dock)?.type).toBe('submit')
  dock.unmount()

  const plain = await mountDock(false)
  reply(plain, 'msg-3', true)
  await settle()
  expect(action(plain)?.dataset['action']).toBe('sendMessage')
})

test('a click on Stop dispatches the cancel call once, however often Stop is pressed before the answer ends', async () => {
  const dock = await mountDock(true)
  reply(dock, 'msg-3', true)
  await settle()
  const dispatched = answerCancel(dock, async () => undefined) // accepted; the ending push comes later
  press(action(dock))
  await settle()
  expect(dispatched).toEqual(['cancelAnswer'])
  expect(action(dock)?.dataset['action']).toBe('cancelAnswer')
  expect(action(dock)?.getAttribute('aria-busy')).toBe('true')
  press(action(dock))
  await settle()
  expect(dispatched).toEqual(['cancelAnswer'])
  finish(dock, 'msg-3')
  await settle()
  expect(action(dock)?.dataset['action']).toBe('sendMessage')
  expect(dock.root.querySelector('[role="alert"]')).toBeNull()

  reply(dock, 'msg-4', true) // the latch ends with the answer: the next one can be stopped
  await settle()
  press(action(dock))
  await settle()
  expect(dispatched).toEqual(['cancelAnswer', 'cancelAnswer'])
})

test('an answer that ended before the cancel call answered leaves Stop usable for the next one', async () => {
  const dock = await mountDock(true)
  reply(dock, 'msg-3', true)
  await settle()
  const dispatched = answerCancel(dock, async () => {
    finish(dock, 'msg-3')
    await settle() // the ending push arrives first
  })
  press(action(dock))
  await settle()
  expect(action(dock)?.dataset['action']).toBe('sendMessage')
  expect(action(dock)?.getAttribute('aria-busy')).toBeNull()
  reply(dock, 'msg-4', true)
  await settle()
  press(action(dock))
  await settle()
  expect(dispatched).toEqual(['cancelAnswer', 'cancelAnswer'])
})

test('when the answer ends, focus on the button or lost since Stop was pressed goes to the composer', async () => {
  const dock = await mountDock(true)
  reply(dock, 'msg-3', true)
  await settle()
  answerCancel(dock, async () => finish(dock, 'msg-3'))
  action(dock)?.focus()
  press(action(dock), 0)
  await settle()
  expect(action(dock)?.dataset['action']).toBe('sendMessage')
  expect(document.activeElement).toBe(composer(dock))

  reply(dock, 'msg-4', true) // the answer ends by itself while the reader sits on Stop
  await settle()
  action(dock)?.focus()
  finish(dock, 'msg-4')
  await settle()
  expect(document.activeElement).toBe(composer(dock))

  reply(dock, 'msg-5', true) // Stop pressed, then the reader moved on: focus stays where they went
  await settle()
  answerCancel(dock, async () => undefined)
  press(action(dock))
  await settle()
  const chat = dock.root.querySelector<HTMLButtonElement>('.ui-agent-dock__mode')
  chat?.focus()
  finish(dock, 'msg-5')
  await settle()
  expect(document.activeElement).toBe(chat)
})

test('a press on the button just after the answer ended sends nothing: a double click on Stop keeps the draft', async () => {
  const dock = await mountDock(true)
  let now = 1000
  const clock = spyOn(performance, 'now').mockImplementation(() => now)
  try {
    reply(dock, 'msg-3', true)
    await settle()
    answerCancel(dock, async () => finish(dock, 'msg-3'))
    write(dock, 'dark mode')
    press(action(dock))
    await settle()
    expect(action(dock)?.dataset['action']).toBe('sendMessage')
    now += 250 // the second click of the double click lands on Send
    press(action(dock), 2)
    await settle()
    expect(sent(dock, 'dark mode')).toBe(false)
    expect(composer(dock).value).toBe('dark mode')
    now += 400 // past the guard: a press sends
    press(action(dock))
    await settle()
    expect(sent(dock, 'dark mode')).toBe(true)
  } finally {
    clock.mockRestore()
  }
})

test('a refused cancel shows in the alert and Stop stays', async () => {
  const dock = await mountDock(true)
  reply(dock, 'msg-3', true)
  await settle()
  answerCancel(dock, async () => {
    throw new ApiError(409, { code: 'conflict', message: 'The answer cannot be stopped now.' })
  })
  action(dock)?.click()
  await settle()
  expect(dock.root.querySelector('[role="alert"]')?.textContent).toBe('The answer cannot be stopped now.')
  expect(action(dock)?.dataset['action']).toBe('cancelAnswer')
})

test('Enter and the form send nothing while the agent answers and keep the draft; after the answer Enter sends', async () => {
  const dock = await mountDock(true)
  write(dock, 'Is it done?')
  key(composer(dock), 'Enter')
  await settle()
  expect(sent(dock, 'Is it done?')).toBe(true)
  expect(action(dock)?.dataset['action']).toBe('cancelAnswer') // the agent owes an answer
  write(dock, 'And the export?')
  const enter = key(composer(dock), 'Enter')
  dock.root.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle()
  expect(enter.defaultPrevented).toBe(true)
  expect(sent(dock, 'And the export?')).toBe(false)
  expect(composer(dock).value).toBe('And the export?')
  reply(dock, 'msg-4', false)
  await settle()
  key(composer(dock), 'Enter')
  await settle()
  expect(sent(dock, 'And the export?')).toBe(true)
  expect(composer(dock).value).toBe('')
})

test('a reader scrolled up stays put and gets Jump to latest; a reader at the bottom and a sent message follow', async () => {
  const dock = await mountDock(false)
  const log = dock.root.querySelector<HTMLElement>('[role="log"]') as HTMLElement
  expect(log.getAttribute('aria-label')).toBe('Conversation') // a tab stop and a focus target has a name, not the dock's
  let top = 0
  const scrolls: number[] = []
  Object.defineProperties(log, {
    scrollHeight: { get: () => 1000 },
    clientHeight: { get: () => 400 },
    scrollTop: { get: () => top },
  })
  const scrollTo = (to: number) => {
    top = to
    log.dispatchEvent(new Event('scroll'))
  }
  // The dock's own scroll lands at the bottom and fires a scroll event, as in a browser.
  log.scrollTo = ((options: ScrollToOptions) => {
    scrolls.push(options.top ?? 0)
    scrollTo(600)
  }) as typeof log.scrollTo
  log.style.lineHeight = '24px' // the slack: one line
  const jump = () => dock.root.querySelector<HTMLButtonElement>('.ui-agent-dock__jump')

  scrollTo(0) // the reader is at the top
  reply(dock, 'msg-3', false)
  await settle()
  expect(scrolls).toEqual([])
  expect(jump()?.textContent).toContain('Jump to latest')

  jump()?.click()
  await settle()
  expect(scrolls).toEqual([1000])
  expect(jump()).toBeNull()
  expect(document.activeElement).toBe(log)

  reply(dock, 'msg-4', false) // at the bottom now: the log follows
  await settle()
  expect(scrolls).toEqual([1000, 1000])
  expect(jump()).toBeNull()

  dock.engine.store.update('conversation', 'msg-4', { text: 'msg-4 grows' }) // the newest text grows at the bottom
  await settle()
  expect(scrolls).toEqual([1000, 1000, 1000])

  scrollTo(599) // a step up of one pixel escapes at once
  dock.engine.store.update('conversation', 'msg-4', { text: 'msg-4 grows further' }) // and grows below the reader
  await settle()
  expect(scrolls).toEqual([1000, 1000, 1000])
  expect(jump()).not.toBeNull()
  jump()?.click()
  await settle()
  expect(scrolls).toEqual([1000, 1000, 1000, 1000])

  scrollTo(590) // a step up smaller than a line escapes at once
  reply(dock, 'msg-5', false)
  await settle()
  expect(scrolls).toEqual([1000, 1000, 1000, 1000])
  expect(jump()).not.toBeNull()
  scrollTo(0)
  scrollTo(590) // on the way down a line from the bottom counts
  expect(jump()?.isConnected ?? false).toBe(true)
  await settle()
  expect(jump()).toBeNull()
  reply(dock, 'msg-6', false)
  await settle()
  expect(scrolls).toEqual([1000, 1000, 1000, 1000, 1000])

  scrollTo(0)
  write(dock, 'Thanks')
  key(composer(dock), 'Enter')
  await settle()
  expect(scrolls).toEqual([1000, 1000, 1000, 1000, 1000, 1000, 1000]) // on send, then on the sent message
  expect(jump()).toBeNull()
})

test('a step up in the frame of the dock\'s own scroll still escapes (one scroll event for both)', async () => {
  const dock = await mountDock(false)
  const log = dock.root.querySelector<HTMLElement>('[role="log"]') as HTMLElement
  let height = 1000
  let top = 600
  const scrolls: number[] = []
  Object.defineProperties(log, {
    scrollHeight: { get: () => height },
    clientHeight: { get: () => 400 },
    scrollTop: { get: () => top },
  })
  log.style.lineHeight = '24px'
  log.scrollTo = ((options: ScrollToOptions) => {
    scrolls.push(options.top ?? 0)
    top = height - 400 // no scroll event yet: the browser sends one per frame
  }) as typeof log.scrollTo
  log.dispatchEvent(new Event('scroll')) // at the bottom
  height = 1042
  dock.engine.store.update('conversation', 'msg-2', { text: 'grows' }) // the dock follows to 642
  await settle()
  expect(top).toBe(642)
  top = 639 // the reader's 3 px step up, in the same frame
  log.dispatchEvent(new Event('scroll'))
  height = 1084
  dock.engine.store.update('conversation', 'msg-2', { text: 'grows further' })
  await settle()
  expect(top).toBe(639)
  expect(scrolls).toEqual([1042])
  expect(dock.root.querySelector('.ui-agent-dock__jump')).not.toBeNull()
})

test('a box that changes size keeps a following reader at the bottom and a reader who scrolled up where they are', async () => {
  const dock = await mountDock(false)
  const log = dock.root.querySelector<HTMLElement>('[role="log"]') as HTMLElement
  const observer = TestResizeObserver.last
  let height = 1000
  let client = 400
  let top = 600
  const scrolls: number[] = []
  Object.defineProperties(log, {
    scrollHeight: { get: () => height },
    clientHeight: { get: () => client },
    scrollTop: { get: () => top },
  })
  log.style.lineHeight = '24px'
  log.scrollTo = ((options: ScrollToOptions) => {
    scrolls.push(options.top ?? 0)
    top = height - client
  }) as typeof log.scrollTo
  const scrolled = () => log.dispatchEvent(new Event('scroll'))
  scrolled() // at the bottom: following

  client = 401 // the box grows by 1 px; the browser clamps the position 1 px up,
  top = 599
  observer?.report() // reports the new size in the frame of the layout,
  scrolled() // and sends the clamp's scroll event in the next frame
  height = 1042
  dock.engine.store.update('conversation', 'msg-2', { text: 'grows' })
  await settle()
  expect(top).toBe(641)
  expect(dock.root.querySelector('.ui-agent-dock__jump')).toBeNull()

  client = 341 // a draft over several lines: the box shrinks, the reader stays at the bottom
  observer?.report()
  expect(top).toBe(701)

  top = 100 // a reader who scrolled up stays where they are
  scrolled()
  const before = scrolls.length
  client = 300
  observer?.report()
  client = 400
  observer?.report()
  expect(top).toBe(100)
  expect(scrolls.length).toBe(before)

  dock.unmount()
  view = undefined
  expect(observer?.disconnected).toBe(true)
})

/** An agent message with `text`; the row of the thread it renders. */
async function answer(mounted: Mounted, text: string): Promise<HTMLElement> {
  mounted.engine.store.insert('conversation', { id: 'msg-3', role: 'agent', text, createdAt: new Date().toISOString() })
  await settle()
  return [...mounted.root.querySelectorAll<HTMLElement>('.ui-agent-message')].at(-1) as HTMLElement
}

test('an agent answers in markdown, a user in plain text, and raw HTML stays text', async () => {
  const dock = await mountDock(false)
  const row = await answer(dock, '**Two** customers <img src=x onerror=alert(1)>')
  expect(row.querySelector('strong')?.textContent).toBe('Two')
  expect(row.querySelector('img')).toBeNull()
  expect(row.textContent).toContain('<img src=x onerror=alert(1)>')
  write(dock, '**mine**')
  key(composer(dock), 'Enter')
  await settle()
  const mine = [...dock.root.querySelectorAll<HTMLElement>('.ui-agent-message[data-variant="user"]')].at(-1)
  expect(mine?.textContent).toContain('**mine**')
})

test('a plain press on a link into the app navigates; every other press stays the browser\'s', async () => {
  const paths: string[] = []
  const mounted = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, onNavigate: (path: string) => paths.push(path) }))
  view = mounted
  await settle()
  const row = await answer(mounted, '[Acme](/customers/cus-1?tab=orders#top) [export](/api/v1/customers/export) [docs](https://docs.example/a)')
  const [acme, file, docs] = [...row.querySelectorAll('a')]
  const pressed = (link: HTMLAnchorElement | undefined, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
    // The browser's own navigation must not run in jsdom, so the dock's answer is read before it.
    let handled = false
    mounted.root.addEventListener('click', () => { handled = event.defaultPrevented; event.preventDefault() }, { once: true })
    link?.dispatchEvent(event)
    return handled
  }
  expect(pressed(acme, { ctrlKey: true })).toBe(false)
  expect(pressed(acme, { metaKey: true })).toBe(false)
  expect(pressed(acme, { button: 1 })).toBe(false)
  expect(pressed(file)).toBe(false)
  expect(pressed(docs)).toBe(false)
  expect(paths).toEqual([])
  expect(pressed(acme)).toBe(true)
  expect(paths).toEqual(['/customers/cus-1?tab=orders#top'])
})

test('a run that has not written shows Thinking and no bubble', async () => {
  const dock = await mountDock(false)
  const bubbles = () => dock.root.querySelectorAll('.ui-agent-message').length
  const before = bubbles()
  dock.engine.store.insert('conversation', { id: 'msg-3', role: 'agent', text: '', createdAt: new Date().toISOString(), streaming: true })
  await settle()
  expect(dock.root.querySelector('.ui-agent-dock__thinking')?.textContent).toContain('Thinking')
  expect(bubbles()).toBe(before)
  dock.engine.store.update('conversation', 'msg-3', { text: 'Two' })
  await settle()
  expect(dock.root.querySelector('.ui-agent-dock__thinking')).toBeNull()
  expect(bubbles()).toBe(before + 1)
})

test('a failed run shows why; Retry, on the newest message only, calls with its id and leaves the focus in the dock', async () => {
  const retryAnswer = mutation<{ id: string }, undefined, unknown>({ name: 'retryAnswer', method: 'POST', path: '/conversation/{id}/retry', pathParameters: ['id'], body: false, content: false })
  const mounted = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, retry: retryAnswer }))
  view = mounted
  await settle()
  const retried: unknown[] = []
  const connection = mounted.pair.value.connection
  connection.call = (async (_target: unknown, parameters: { id: string }) => {
    retried.push(parameters)
    mounted.engine.store.update('conversation', parameters.id, { error: '', streaming: true, text: '' })
    await settle()
  }) as unknown as LiveConnection['call']
  const errors = () => [...mounted.root.querySelectorAll('.ui-agent-message__error')].map(line => line.textContent)
  const retry = () => mounted.root.querySelector<HTMLButtonElement>('[data-action="retryAnswer"]')
  mounted.engine.store.insert('conversation', { id: 'msg-3', role: 'agent', text: 'Half', createdAt: new Date().toISOString(), error: 'The model did not answer.' })
  await settle()
  expect(errors()).toEqual(['The model did not answer.'])
  retry()?.focus()
  press(retry(), 0)
  await settle(8)
  expect(retried).toEqual([{ id: 'msg-3' }])
  expect(errors()).toEqual([])
  expect(document.activeElement).toBe(mounted.root.querySelector('[role="log"]'))

  mounted.engine.store.update('conversation', 'msg-3', { error: 'Again no answer.', streaming: false })
  mounted.engine.store.insert('conversation', { id: 'msg-4', role: 'user', text: 'Then tell me the date', createdAt: new Date().toISOString() })
  await settle()
  expect(errors()).toEqual(['Again no answer.'])
  expect(retry()).toBeNull()
})

test('the live region says Thinking and the finished answer once, never the pushes or the history', async () => {
  const dock = await mountDock(false)
  const region = dock.root.querySelector('[aria-live="polite"]')
  expect(dock.root.querySelector('[role="log"]')?.getAttribute('aria-live')).toBe('off')
  expect(dock.root.querySelector('[role="log"] [role="status"]')).toBeNull()
  expect(region?.textContent).toBe('') // the thread was there on load
  const heard: (string | null | undefined)[] = []
  const observer = new MutationObserver(() => heard.push(region?.textContent))
  observer.observe(region as Element, { childList: true, characterData: true, subtree: true })
  write(dock, 'Which ones?')
  key(composer(dock), 'Enter')
  await settle()
  dock.engine.store.insert('conversation', { id: 'msg-3', role: 'agent', text: '', createdAt: new Date().toISOString(), streaming: true })
  await settle()
  for (const text of ['**Two**', '**Two** customers', '**Two** customers:\n\n- Acme']) {
    dock.engine.store.update('conversation', 'msg-3', { text })
    await settle()
  }
  expect(heard).toEqual(['Thinking'])
  dock.engine.store.update('conversation', 'msg-3', { text: '**Two** customers:\n\n- Acme\n- Globex', streaming: false })
  await settle()
  expect(heard).toEqual(['Thinking', 'Two customers: Acme Globex'])
  dock.engine.store.update('conversation', 'msg-1', { text: 'edited' })
  await settle()
  expect(heard).toHaveLength(2)
  observer.disconnect()
})

test('the steps of a working agent stand in for Thinking, are said one by one and open when one fails', async () => {
  const mounted = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, stepsOf: (message: Message) => message.steps }))
test('the live region keeps the words around a line break apart', async () => {
  const dock = await mountDock(false)
  await answer(dock, 'Open: 3\nPaid: 2')
  expect(dock.root.querySelector('[aria-live="polite"]')?.textContent).toBe('Open: 3 Paid: 2')
})

  view = mounted
  await settle()
  const region = mounted.root.querySelector('[aria-live="polite"]')
  const details = () => mounted.root.querySelector<HTMLDetailsElement>('.ui-agent-steps')
  const summary = () => details()?.querySelector('summary')
  const push = async (patch: Partial<Message>) => {
    mounted.engine.store.update('conversation', 'msg-3', patch)
    await settle()
  }
  mounted.engine.store.insert('conversation', { id: 'msg-3', role: 'agent', text: '', createdAt: new Date().toISOString(), streaming: true, steps: [{ id: '1', label: 'Searching customers', status: 'running' }] })
  await settle()
  expect(summary()?.textContent).toBe('Searching customers')
  expect(region?.textContent).toBe('Searching customers')
  expect(mounted.root.querySelector('.ui-agent-dock__thinking')).toBeNull()
  expect(details()?.querySelector('[aria-current="step"]')?.textContent).toContain('Running: Searching customers')
  expect(details()?.open).toBe(false)

  await push({ steps: [{ id: '1', label: 'Searched customers', status: 'done', detail: '3 found' }] }) // between two steps
  expect(summary()?.textContent).toBe('1 step')
  expect(mounted.root.querySelector('.ui-agent-dock__thinking')).not.toBeNull()

  await push({ steps: [{ id: '1', label: 'Searched customers', status: 'done', detail: '3 found' }, { id: '2', label: 'Asked billing', status: 'failed', detail: 'No answer' }], text: 'Three.', streaming: false })
  expect(summary()?.textContent).toBe('2 steps, 1 failed')
  expect(details()?.open).toBe(true)
  expect(region?.textContent).toBe('Three.')
})

test('steps the user closed stay closed when one fails', async () => {
  const mounted = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, stepsOf: (message: Message) => message.steps }))
  view = mounted
  await settle()
  mounted.engine.store.insert('conversation', { id: 'msg-3', role: 'agent', text: '', createdAt: new Date().toISOString(), streaming: true, steps: [{ id: '1', label: 'Searching', status: 'running' }] })
  await settle()
  const details = mounted.root.querySelector<HTMLDetailsElement>('.ui-agent-steps')
  details?.querySelector('summary')?.click()
  await settle()
  expect(details?.open).toBe(true)
  details?.querySelector('summary')?.click()
  await settle()
  mounted.engine.store.update('conversation', 'msg-3', { steps: [{ id: '1', label: 'Searching', status: 'failed' }] })
  await settle()
  expect(details?.querySelector('summary')?.textContent).toContain('1 failed')
  expect(details?.open).toBe(false)
})

test('a plan says what Do it will do, and where it failed', async () => {
  const plan = { goal: 'Create Globex', steps: [{ kind: 'spotlight', target: { selector: 'textarea' }, say: 'Opening the form' }, { kind: 'click', target: { selector: 'textarea' }, say: 'Creating it' }] }
  const mounted = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, planOf: (message: Message) => (message.id === 'msg-2' ? plan : undefined) }))
  view = mounted
  await settle()
  const states = () => [...mounted.root.querySelectorAll<HTMLElement>('.ui-agent-steps__step')].map(step => step.dataset['state'])
  expect(mounted.root.querySelector('.ui-agent-steps summary')?.textContent).toBe('Create Globex, 2 steps')
  expect(states()).toEqual(['waiting', 'waiting'])
  const cursor = mounted.root.querySelector<HTMLButtonElement>('.ui-agent-message__plan button:last-child')
  jest.useFakeTimers()
  cursor?.click()
  await nextTick()
  expect(states()).toEqual(['running', 'waiting'])
  for (let waited = 0; waited < 5000; waited += 100) {
    jest.advanceTimersByTime(100)
    for (let round = 0; round < 5; round++) await Promise.resolve()
  }
  jest.useRealTimers()
  await settle()
  expect(states()).toEqual(['done', 'failed']) // the click aims at the dock's own field (D108)
  expect(mounted.root.querySelector('.ui-agent-steps summary')?.textContent).toBe('Create Globex, 2 steps, 1 failed')
  expect(mounted.root.querySelector('[role="alert"]')?.textContent).toBe('The assistant could not find the next step on this page.')
})

test('an empty thread offers three questions; a press sends one, keeps the draft and leaves the focus in the composer', async () => {
  const dock = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, suggestions: ['One?', 'Two?', 'Three?', 'Four?'] }))
  view = dock
  dock.engine.store.tables.conversation.splice(0) // before the first read
  const questions = () => [...dock.root.querySelectorAll<HTMLButtonElement>('.ui-agent-dock__suggestion')]
  expect(dock.root.querySelector('.ui-agent-dock__empty')).toBeNull() // still loading
  await settle()
  expect(dock.root.querySelector('.ui-agent-dock__hint')?.textContent).toBe('Ask about this app, or let me show you where things are.')
  expect(questions().map(question => question.textContent)).toEqual(['One?', 'Two?', 'Three?'])
  write(dock, 'half a thought')
  questions()[1]?.focus()
  questions()[1]?.click()
  await settle()
  expect(sent(dock, 'Two?')).toBe(true)
  expect(composer(dock).value).toBe('half a thought')
  expect(document.activeElement).toBe(composer(dock))
  expect(dock.root.querySelector('.ui-agent-dock__empty')).toBeNull()
})

test('a thread that could not be read is not an empty one', async () => {
  const forbidden = { ...live.conversation, target: 'billing' }
  const dock = mount(AgentDock as Component, () => ({ conversation: forbidden, send: calls.sendMessage, suggestions: ['One?'] }))
  view = dock
  await settle()
  expect(dock.root.querySelector('.ui-banner')).not.toBeNull()
  expect(dock.root.querySelector('.ui-agent-dock__empty')).toBeNull()
})
test('Do it on the plan that runs does not start it again, and closing the dock says that it ended', async () => {
  const running: boolean[] = []
  // An app may build the plan from the row on every read: a new object each time.
  const planOf = (message: Message) => (message.id === 'msg-2' ? { goal: 'x', steps: ['One', 'Two'].map(say => ({ kind: 'spotlight', target: { selector: 'textarea' }, say })) } : undefined)
  const mounted = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, planOf, onRunning: (now: boolean) => running.push(now) }))
  view = mounted
  await settle()
  const states = () => [...mounted.root.querySelectorAll<HTMLElement>('.ui-agent-steps__step')].map(step => step.dataset['state'])
  const doIt = () => mounted.root.querySelector<HTMLButtonElement>('.ui-agent-message__plan button:last-child')?.click()
  jest.useFakeTimers()
  doIt()
  for (let waited = 0; waited < 2000; waited += 100) {
    jest.advanceTimersByTime(100)
    for (let round = 0; round < 5; round++) await Promise.resolve()
  }
  jest.useRealTimers()
  expect(states()).toEqual(['done', 'running'])
  mounted.engine.store.update('conversation', 'msg-1', { text: 'edited' })
  await settle()
  doIt()
  await settle()
  expect(states()).toEqual(['done', 'running'])
  expect(running).toEqual([true])
  mounted.unmount()
  expect(running).toEqual([true, false])
})

test('an empty thread offers three questions; a press sends one, keeps the draft and leaves the focus in the composer', async () => {
  const dock = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, suggestions: ['One?', 'Two?', 'Three?', 'Four?'] }))
  view = dock
  dock.engine.store.tables.conversation.splice(0) // before the first read
  const questions = () => [...dock.root.querySelectorAll<HTMLButtonElement>('.ui-agent-dock__suggestion')]
  expect(dock.root.querySelector('.ui-agent-dock__empty')).toBeNull() // still loading
  await settle()
  expect(dock.root.querySelector('.ui-agent-dock__hint')?.textContent).toBe('Ask about this app, or let me show you where things are.')
  expect(questions().map(question => question.textContent)).toEqual(['One?', 'Two?', 'Three?'])
  write(dock, 'half a thought')
  questions()[1]?.focus()
  questions()[1]?.click()
  await settle()
  expect(sent(dock, 'Two?')).toBe(true)
  expect(composer(dock).value).toBe('half a thought')
  expect(document.activeElement).toBe(composer(dock))
  expect(dock.root.querySelector('.ui-agent-dock__empty')).toBeNull()
})

test('a starter question goes out once, however late the thread shows it; a refused one can be pressed again', async () => {
  const dock = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, suggestions: ['One?', 'Two?'] }))
  view = dock
  dock.engine.store.tables.conversation.splice(0)
  await settle()
  const question = (index: number) => dock.root.querySelectorAll<HTMLButtonElement>('.ui-agent-dock__suggestion')[index]
  const asked: unknown[] = []
  let refused = true
  dock.pair.value.connection.call = (async (_target: unknown, _parameters: unknown, body: { text: string }) => {
    asked.push(body.text)
    if (refused) throw new ApiError(503, { code: 'unavailable', message: 'Try again.' })
  }) as unknown as LiveConnection['call']
  question(0)?.click()
  await settle()
  expect(dock.root.querySelector('[role="alert"]')?.textContent).toBe('Try again.')
  refused = false
  question(0)?.click()
  await settle() // accepted, the push is still on its way
  expect(question(0)?.getAttribute('aria-busy')).toBe('true')
  question(0)?.click()
  question(1)?.click()
  await settle()
  expect(asked).toEqual(['One?', 'One?'])
})

test('what the user types while a message is on its way stays in the composer', async () => {
  const dock = await mountDock(false)
  let accept = (): void => undefined
  dock.pair.value.connection.call = (() => new Promise<void>(resolve => { accept = resolve })) as unknown as LiveConnection['call']
  write(dock, 'One')
  key(composer(dock), 'Enter')
  await settle()
  write(dock, 'One more thing')
  accept()
  await settle()
  expect(composer(dock).value).toBe('One more thing')
})

test('a thread that could not be read is not an empty one', async () => {
  const forbidden = { ...live.conversation, target: 'billing' }
  const dock = mount(AgentDock as Component, () => ({ conversation: forbidden, send: calls.sendMessage, suggestions: ['One?'] }))
  view = dock
  await settle()
  expect(dock.root.querySelector('.ui-banner')).not.toBeNull()
  expect(dock.root.querySelector('.ui-agent-dock__empty')).toBeNull()
})
