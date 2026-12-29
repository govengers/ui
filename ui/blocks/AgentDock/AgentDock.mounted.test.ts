// AgentDock mounted (D69, D98): what it asks of the server and how often, and where the focus goes.
// What an answer shows is in AgentAnswer.mounted.test.ts, how the thread scrolls in MessageList's tests.
import { afterEach, expect, spyOn, test } from 'bun:test'
import { nextTick, shallowRef, type Component } from 'vue'
import { ApiError, mutation, type LiveConnection, type NoParameters } from '../../../demo/src/api/runtime'
import { calls, live, type Message } from '../../../demo/src/fake/api'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import type { ComposerChip } from '../Composer/composer'
import AgentDock from './AgentDock.vue'

// The fake engine has none of them; `answer` answers them in the test.
const call = (name: string) => mutation<NoParameters, undefined, unknown>({ name, method: 'POST', path: `/${name}`, pathParameters: [], body: false, content: false })
const cancel = call('cancelAnswer')
const renew = call('newConversation')
const retry = mutation<{ id: string }, undefined, unknown>({ name: 'retryAnswer', method: 'POST', path: '/conversation/{id}/retry', pathParameters: ['id'], body: false, content: false })

usePopovers()
afterEach(() => document.documentElement.removeAttribute('style'))

async function mountDock(more: Record<string, unknown> = {}, empty = false) {
  const view = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, ...more }))
  if (empty) view.engine.store.tables.conversation.splice(0) // before the first read
  await settle()
  return view
}

const field = (view: Mounted) => view.root.querySelector('textarea')!
/** The composer's one Button: Send, or Stop while the agent answers. */
const action = (view: Mounted) => view.root.querySelector<HTMLButtonElement>('[data-composer-send]')!
const named = (view: Mounted, name: string) => [...view.root.querySelectorAll<HTMLButtonElement>('button')].find(one => (one.getAttribute('aria-label') ?? one.textContent?.trim()) === name)
const alert = (view: Mounted) => view.root.querySelector('[role="alert"]')?.textContent
const questions = (view: Mounted) => view.engine.store.tables.conversation.filter(message => message.role === 'user').map(message => message.text)
const reply = (view: Mounted, id: string, more: Partial<Message> = {}) => view.engine.store.insert('conversation', { id, role: 'agent', text: 'Half an answer', createdAt: new Date().toISOString(), streaming: true, ...more })
const finish = (view: Mounted, id: string) => view.engine.store.update('conversation', id, { text: 'The whole answer', streaming: false })

async function ask(view: Mounted, text: string): Promise<void> {
  field(view).value = text
  field(view).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  key(field(view), 'Enter')
  await settle()
}

/** `name` answers with `then` instead of reaching the engine; every one called is in the list. */
function answer(view: Mounted, name: string, then: () => Promise<unknown>): unknown[] {
  const called: unknown[] = []
  const connection = view.pair.value.connection
  const own = connection.call.bind(connection)
  connection.call = (async (target, parameters, body, options) => {
    if (target.name !== name) return own(target, parameters, body, options)
    called.push(Object.keys(parameters).length > 0 ? parameters : body)
    return then()
  }) as LiveConnection['call']
  return called
}

test('Stop stands where Send was while an answer comes, only with a call for it, and is taken once', async () => {
  const view = await mountDock({ cancel })
  expect(action(view).dataset['action']).toBe('sendMessage')
  reply(view, 'msg-3')
  await settle()
  expect(action(view).dataset['action']).toBe('cancelAnswer')
  expect(action(view).getAttribute('aria-label')).toBe('Stop')
  const stopped = answer(view, 'cancelAnswer', async () => undefined) // accepted; the push that ends it comes later
  action(view).click()
  await settle()
  action(view).click()
  await settle()
  expect(stopped).toHaveLength(1)
  finish(view, 'msg-3')
  await settle()
  expect(action(view).dataset['action']).toBe('sendMessage')
  reply(view, 'msg-4')
  await settle()
  action(view).click()
  await settle()
  expect(stopped).toHaveLength(2)
  view.unmount()

  const plain = await mountDock()
  reply(plain, 'msg-3')
  await settle()
  expect(action(plain).dataset['action']).toBe('sendMessage')
})

test('a refused Stop says why and stays', async () => {
  const view = await mountDock({ cancel })
  reply(view, 'msg-3')
  await settle()
  answer(view, 'cancelAnswer', async () => { throw new ApiError(409, { code: 'conflict', message: 'The answer cannot be stopped now.' }) })
  action(view).click()
  await settle()
  expect(alert(view)).toBe('The answer cannot be stopped now.')
  expect(action(view).dataset['action']).toBe('cancelAnswer')
})

test('a question asked while the agent answers waits for the end of the answer, and stays when that one failed', async () => {
  const view = await mountDock({ cancel })
  await ask(view, 'Is it done?')
  expect(questions(view)).toContain('Is it done?')
  await ask(view, 'And the export?')
  expect(questions(view)).not.toContain('And the export?')
  expect(view.root.querySelector('.ui-composer')?.textContent).toContain('And the export?')
  reply(view, 'msg-4', { streaming: false })
  await settle()
  expect(questions(view)).toContain('And the export?')

  await ask(view, 'And the week before?')
  reply(view, 'msg-6', { streaming: false, text: '', error: 'The model did not answer.' })
  await settle()
  expect(questions(view)).not.toContain('And the week before?')
  expect(view.root.querySelector('.ui-composer')?.textContent).toContain('And the week before?')
})

test('Retry goes out once, however often it is pressed before the thread shows it, and again after a refusal', async () => {
  const view = await mountDock({ retry })
  reply(view, 'msg-3', { streaming: false, error: 'The model did not answer.' })
  await settle()
  const button = () => view.root.querySelector<HTMLButtonElement>('[data-action="retryAnswer"]')
  let refused = true
  const called = answer(view, 'retryAnswer', async () => { if (refused) throw new ApiError(409, { code: 'conflict', message: 'Try again in a minute.' }) })
  button()?.click()
  button()?.click()
  await settle()
  expect(called).toEqual([{ id: 'msg-3' }])
  expect(alert(view)).toBe('Try again in a minute.')

  refused = false
  button()?.click()
  await settle() // accepted, the push is still on its way
  button()?.click()
  button()?.click()
  await settle()
  expect(called).toEqual([{ id: 'msg-3' }, { id: 'msg-3' }])
  expect(button()?.getAttribute('aria-busy')).toBe('true')
  expect(alert(view)).toBeUndefined()

  view.engine.store.update('conversation', 'msg-3', { error: '', streaming: true, text: '' })
  await settle()
  expect(button()).toBeNull()
  view.engine.store.update('conversation', 'msg-3', { error: 'Again no answer.', streaming: false })
  await settle()
  button()?.click()
  await settle()
  expect(called).toHaveLength(3)
})

test('only the newest answer can be tried again, and not one that waits for a yes', async () => {
  const approval: NonNullable<Message['approval']> = { status: 'pending', writes: [{ title: 'Delete order SO-10300' }] }
  const view = await mountDock({ retry, approvalOf: (message: Message) => message.approval })
  reply(view, 'msg-3', { streaming: false, error: 'The model did not answer.' })
  await settle()
  expect(view.root.querySelectorAll('[data-action="retryAnswer"]')).toHaveLength(1)
  view.engine.store.insert('conversation', { id: 'msg-4', role: 'user', text: 'Then tell me the date', createdAt: new Date().toISOString() })
  await settle()
  expect(view.root.querySelector('[data-action="retryAnswer"]')).toBeNull()
  reply(view, 'msg-5', { streaming: false, approval })
  await settle()
  expect(view.root.querySelector('[data-action="retryAnswer"]')).toBeNull()
})

test('an empty thread offers three questions; one goes out once, keeps the draft and leaves the focus in the composer', async () => {
  const view = await mountDock({ suggestions: ['One?', 'Two?', 'Three?', 'Four?'] }, true)
  const offered = () => [...view.root.querySelectorAll<HTMLButtonElement>('.ui-agent-replies__one')]
  expect(offered().map(one => one.textContent)).toEqual(['One?', 'Two?', 'Three?'])
  field(view).value = 'half a thought'
  field(view).dispatchEvent(new Event('input', { bubbles: true }))
  let refused = true
  const sent = answer(view, 'sendMessage', async () => { if (refused) throw new ApiError(409, { code: 'conflict', message: 'Try again.' }) })
  offered()[1]?.click()
  await settle()
  expect(alert(view)).toBe('Try again.')
  refused = false
  offered()[1]?.focus()
  offered()[1]?.click()
  offered()[1]?.click()
  await settle()
  offered()[0]?.click()
  await settle()
  expect(sent).toEqual([{ text: 'Two?', mode: 'chat' }, { text: 'Two?', mode: 'chat' }])
  expect(field(view).value).toBe('half a thought')
  // Pressed twice: the second press puts the focus back on the Button, which goes when the question has come.
  expect(document.activeElement).toBe(offered()[1]!)
  view.engine.store.insert('conversation', { id: 'q1', role: 'user', text: 'Two?', createdAt: new Date().toISOString() })
  await settle()
  expect(offered()).toEqual([])
  expect(document.activeElement).toBe(field(view))
})

test('a thread that could not be read is not an empty one', async () => {
  const view = await mountDock({ conversation: { ...live.conversation, target: 'billing' }, suggestions: ['One?'] }, true)
  expect(view.root.querySelector('.ui-banner')?.textContent).toMatch(/[A-Z].*\./) // a sentence, not the code of the server
  expect(view.root.querySelector('.ui-agent-dock__hint')).toBeNull()
})

test('a question carries the mode that is set and the records it is about; without plans there is no mode to set', async () => {
  const plain = await mountDock()
  expect(plain.root.querySelector('.ui-agent-modes')).toBeNull()
  plain.unmount()
  const one = await mountDock({ planOf: () => undefined, modes: ['chat'] })
  expect(one.root.querySelector('.ui-agent-modes')).toBeNull()
  one.unmount()

  let mode = 'chat'
  const view = await mountDock({ planOf: () => undefined, about: [{ id: 'cus-4', label: 'Bar Centrale' }], 'onUpdate:mode': (to: string) => { mode = to } })
  view.root.querySelector<HTMLButtonElement>('.ui-agent-modes')?.click()
  await settle()
  ;[...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].at(-1)?.click()
  await settle()
  expect(mode).toBe('drive')
  const sent = answer(view, 'sendMessage', async () => undefined)
  await ask(view, 'Put them on hold')
  expect(sent).toEqual([{ text: 'Put them on hold', mode: 'drive', about: ['cus-4'] }])
})

test('a file goes along as a chip, and its id with the question', async () => {
  const about = shallowRef<readonly ComposerChip[]>([])
  const heard: string[] = []
  const view = mount(AgentDock as Component, () => ({
    conversation: live.conversation, send: calls.sendMessage, attach: '.pdf', about: about.value, 'onUpdate:about': (next: readonly ComposerChip[]) => { about.value = next },
    onFiles: (files: File[]) => { heard.push(...files.map(file => file.name)); about.value = files.map(file => ({ id: 'file-7', label: file.name })) },
  }))
  await settle()
  const picker = view.root.querySelector<HTMLInputElement>('input[type="file"]')!
  expect(picker.accept).toBe('.pdf')
  Object.defineProperty(picker, 'files', { value: [new File(['x'], 'delivery-note.pdf')] })
  picker.dispatchEvent(new Event('change'))
  await settle()
  expect(heard).toEqual(['delivery-note.pdf'])
  const sent = answer(view, 'sendMessage', async () => undefined)
  await ask(view, 'Is all of it on this note?')
  expect(sent).toEqual([{ text: 'Is all of it on this note?', mode: 'chat', about: ['file-7'] }])
  expect(about.value).toEqual([])
})

test('a new conversation begins once, and a refusal is said', async () => {
  const view = await mountDock({ renew })
  const begun = answer(view, 'newConversation', async () => { throw new ApiError(409, { code: 'conflict', message: 'An answer is still being written.' }) })
  const button = view.root.querySelector<HTMLButtonElement>('[data-action="newConversation"]')
  button?.click()
  button?.click()
  await settle()
  expect(begun).toHaveLength(1)
  expect(alert(view)).toBe('An answer is still being written.')
})

test('closing gives the focus to the Button that opens the dock, but not away from who went on', async () => {
  const button = document.createElement('button')
  button.dataset['agentOpen'] = ''
  const elsewhere = document.createElement('input')
  document.body.append(button, elsewhere)
  const view = await mountDock()
  field(view).focus()
  view.unmount()
  await settle()
  expect(document.activeElement).toBe(button)

  const second = await mountDock()
  elsewhere.focus()
  second.unmount()
  await settle()
  expect(document.activeElement).toBe(elsewhere)
})

test('the width follows the arrow keys within its bounds, is kept, and a double click gives it back to the look', async () => {
  const dock = () => document.documentElement.style.getPropertyValue('--ui-dock-w')
  const view = await mountDock()
  const edge = view.root.querySelector<HTMLElement>('[role="separator"]')!
  spyOn(view.root.querySelector<HTMLElement>('.ui-agent-dock')!, 'getBoundingClientRect').mockReturnValue({ width: 400 } as DOMRect)
  expect(dock()).toBe('')
  key(edge, 'ArrowLeft')
  await settle(1)
  expect(dock()).toBe('26rem')
  expect(edge.getAttribute('aria-valuenow')).toBe('26')
  key(edge, 'End')
  expect(dock()).toBe('32rem') // the page keeps half of a window of 1024 px
  expect(edge.getAttribute('aria-valuemax')).toBe('32')
  key(edge, 'Home')
  expect(dock()).toBe('20rem')
  view.unmount()
  document.documentElement.removeAttribute('style')

  const again = await mountDock()
  expect(dock()).toBe('20rem')
  again.root.querySelector('[role="separator"]')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  expect(dock()).toBe('')
  expect(localStorage.getItem('ui.dockWidth')).toBeNull()
})

test('Retry and Answer again hand the focus to the field when they go', async () => {
  const view = await mountDock({ retry })
  reply(view, 'msg-3', { streaming: false, error: 'The model did not answer in time.' })
  await settle()
  answer(view, 'retryAnswer', async () => { view.engine.store.update('conversation', 'msg-3', { error: '', text: '', streaming: true }) })
  named(view, 'Retry')?.focus()
  named(view, 'Retry')?.click()
  await settle()
  expect(named(view, 'Retry')).toBeUndefined()
  expect(document.activeElement).toBe(field(view))
  finish(view, 'msg-3')
  await settle()
  named(view, 'Answer again')?.focus()
  named(view, 'Answer again')?.click()
  await settle()
  expect(document.activeElement).toBe(field(view))
})

test('an answer that asks something can be answered with one press, once, until something newer is there', async () => {
  const view = await mountDock({ repliesOf: (message: Message) => (message.id === 'msg-3' ? ['Yes, both', 'Only the first', 'Neither', 'Later', 'One too many'] : undefined) })
  const offered = () => [...view.root.querySelectorAll<HTMLButtonElement>('.ui-agent-replies__one')]
  reply(view, 'msg-3')
  await settle()
  expect(offered()).toEqual([]) // still being written
  finish(view, 'msg-3')
  await settle()
  expect(offered().map(one => one.textContent)).toEqual(['Yes, both', 'Only the first', 'Neither', 'Later'])
  const sent = answer(view, 'sendMessage', async () => undefined)
  offered()[1]?.click()
  offered()[1]?.click()
  offered()[0]?.click()
  await settle()
  expect(sent).toEqual([{ text: 'Only the first', mode: 'chat' }])
  expect(offered()[1]?.getAttribute('aria-busy') ?? offered()[1]?.dataset['state']).toBeTruthy()
  view.engine.store.insert('conversation', { id: 'q1', role: 'user', text: 'Only the first', createdAt: new Date().toISOString() })
  await settle()
  expect(offered()).toEqual([])
})

test('what went along with a question stands under it', async () => {
  const view = await mountDock({ aboutOf: (message: Message) => (message.id === 'q1' ? [{ id: 'cus-4', label: 'Bar Centrale', icon: 'users' }, { id: 'f1', label: 'delivery-note.pdf' }] : undefined) })
  view.engine.store.insert('conversation', { id: 'q1', role: 'user', text: 'Put them on hold', createdAt: new Date().toISOString() })
  await settle()
  const row = view.root.querySelector('[data-message="q1"]')!
  expect([...row.querySelectorAll('.ui-agent-dock__about li')].map(one => one.textContent)).toEqual(['Bar Centrale', 'delivery-note.pdf'])
  expect(row.querySelector('.ui-message__text')?.textContent?.startsWith('Put them on hold')).toBe(true) // the text keeps its spaces, and has none that nobody wrote
  expect(view.root.querySelectorAll('.ui-agent-dock__about')).toHaveLength(1)
})

test('a request that waits is said, and does not silence the next question', async () => {
  const waits = { status: 'pending', writes: [{ title: 'Delete order SO-10300' }] }
  const view = await mountDock({ approvalOf: (message: Message) => (message.id === 'msg-3' ? waits : undefined) })
  const said = () => view.root.querySelector('.ui-agent-dock > p[aria-live]')?.textContent
  reply(view, 'msg-3', { streaming: false })
  await settle()
  expect(said()).toBe('Needs your approval: Delete order SO-10300')
  view.engine.store.insert('conversation', { id: 'q1', role: 'user', text: 'Who is on hold?', createdAt: new Date().toISOString() })
  await settle()
  expect(said()).toBe('Thinking')
})

test('without a listener for sources, one that has no address offers no Open', async () => {
  const sources = { sourcesOf: () => [{ title: 'Terms of payment', quote: 'Due after 10 days.' }] }
  const offers = async (more: Record<string, unknown>) => {
    const view = await mountDock({ ...sources, ...more })
    reply(view, 'msg-3', { text: 'A reminder goes out after 14 days [1].', streaming: false })
    await settle()
    const mark = [...view.root.querySelectorAll<HTMLElement>('[data-message="msg-3"] .ui-citation-mark')][0]!
    mark.click()
    await settle()
    const found = named(view, 'Open') !== undefined || [...document.querySelectorAll('button')].some(one => one.textContent?.trim() === 'Open')
    view.unmount()
    return found
  }
  expect(await offers({})).toBe(false)
  expect(await offers({ onSource: () => undefined })).toBe(true)
})

test('without a connection a question waits in the composer and goes out when it is back', async () => {
  const view = await mountDock()
  const sent = answer(view, 'sendMessage', async () => undefined)
  field(view).value = 'Who is on hold?'
  field(view).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  view.engine.store.dropSockets() // the harness is back after a few milliseconds
  const link = (): string => view.pair.value.connection.status
  while (link() !== 'reconnecting') await settle(1)
  key(field(view), 'Enter')
  await nextTick()
  expect(sent).toEqual([])
  expect(view.root.querySelector('.ui-agent-dock__composer')?.textContent).toContain('Who is on hold?')
  while (link() !== 'open') await settle(1)
  await settle()
  expect(sent).toEqual([{ text: 'Who is on hold?', mode: 'chat' }])
})

test('what waits is for the conversation it was asked in: a new one gives it back, in the mode it was asked in it goes out', async () => {
  const mode = shallowRef('drive')
  const view = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, cancel, planOf: () => undefined, mode: mode.value }))
  await settle()
  const sent = answer(view, 'sendMessage', async () => undefined)
  reply(view, 'msg-3')
  await settle()
  await ask(view, 'Put them on hold')
  mode.value = 'chat'
  await settle()
  finish(view, 'msg-3')
  await settle()
  expect(sent).toEqual([{ text: 'Put them on hold', mode: 'drive' }])

  reply(view, 'msg-4')
  await settle()
  await ask(view, 'And the week before?')
  for (const { id } of [...view.engine.store.tables.conversation]) view.engine.store.remove('conversation', id)
  await settle()
  expect(sent).toHaveLength(1)
  expect(field(view).value).toBe('And the week before?')
  expect(view.root.querySelector('.ui-composer__waiting')).toBeNull()
})

test('a starter takes along what stands in the field, and a push about something else does not make it ready to be pressed again', async () => {
  const about = shallowRef<readonly ComposerChip[]>([{ id: 'cus-4', label: 'Bar Centrale' }, { id: 'f1', label: 'note.pdf', progress: 0.4 }])
  const view = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, retry, repliesOf: () => ['Yes, check'], about: about.value, 'onUpdate:about': (next: readonly ComposerChip[]) => { about.value = next } }))
  await settle()
  const sent = answer(view, 'sendMessage', async () => undefined)
  const button = () => view.root.querySelector<HTMLButtonElement>('.ui-agent-replies__one')!
  button().click()
  await settle()
  expect(sent).toEqual([{ text: 'Yes, check', mode: 'chat', about: ['cus-4'] }])
  expect(about.value.map(({ id }) => id)).toEqual(['f1'])
  const first = view.engine.store.tables.conversation[0]!
  view.engine.store.update('conversation', first.id, { text: `${first.text} ` })
  await settle()
  button().click()
  await settle()
  expect(sent).toHaveLength(1)
})

test('a write that fails while the person is at the next question is said, one that had failed before is not', async () => {
  const writes = [{ title: 'Delete order SO-10300' }]
  const approvals = shallowRef<Record<string, unknown>>({ 'msg-3': { status: 'approved', writes }, 'msg-1': { status: 'approved', writes, error: 'Long ago.' } })
  const view = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, approvalOf: (message: Message) => approvals.value[message.id] }))
  await settle()
  reply(view, 'msg-3', { streaming: false })
  view.engine.store.insert('conversation', { id: 'q1', role: 'user', text: 'Who is on hold?', createdAt: new Date(Date.now() + 10).toISOString() })
  await settle()
  const said = () => [...view.root.querySelectorAll('.ui-agent-dock > p[aria-live]')].map((one) => one.textContent)
  expect(said()).toEqual(['Thinking', ''])
  approvals.value = { ...approvals.value, 'msg-3': { status: 'approved', writes, error: 'The order has been shipped.' } }
  await settle()
  expect(said()).toEqual(['Thinking', 'Delete order SO-10300: The order has been shipped.'])
})

test('a dock nobody can close has no X, and a record alone is no question', async () => {
  const view = await mountDock({ about: [{ id: 'cus-4', label: 'Bar Centrale' }] })
  expect(named(view, 'Close')).toBeUndefined()
  const sent = answer(view, 'sendMessage', async () => undefined)
  key(field(view), 'Enter')
  await settle()
  expect(sent).toEqual([])
  view.unmount()
  expect(named(await mountDock({ onClose: () => undefined }), 'Close')).toBeDefined()
})

test('a width that was kept in a larger window leaves the page its half, and is there again when the window grows', async () => {
  localStorage.setItem('ui.dockWidth', '44')
  const dock = () => document.documentElement.style.getPropertyValue('--ui-dock-w')
  await mountDock()
  expect(dock()).toBe('32rem')
  const width = window.innerWidth
  Object.defineProperty(window, 'innerWidth', { value: 1600, configurable: true })
  window.dispatchEvent(new Event('resize'))
  expect(dock()).toBe('44rem')
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
  localStorage.removeItem('ui.dockWidth')
})

test('a question typed while a starter is on its way waits for the answer to it', async () => {
  const view = await mountDock({ suggestions: ['Which orders are overdue?'] }, true)
  let arrive = () => {}
  const sent = answer(view, 'sendMessage', () => new Promise<void>((resolve) => { arrive = resolve }))
  named(view, 'Which orders are overdue?')!.click()
  await ask(view, 'And since when?')
  expect(sent).toHaveLength(1)
  expect(view.root.querySelector('.ui-composer__waiting')?.textContent).toContain('And since when?')
  arrive()
  view.engine.store.insert('conversation', { id: 'q1', role: 'user', text: 'Which orders are overdue?', createdAt: new Date().toISOString() })
  reply(view, 'a1', { createdAt: new Date(Date.now() + 1000).toISOString() })
  await settle()
  expect(sent).toHaveLength(1)
  finish(view, 'a1')
  await settle()
  expect(sent.map((body) => (body as { text: string }).text)).toEqual(['Which orders are overdue?', 'And since when?'])
})

test('a question that waits goes out by hand only when the answer asks for a yes', async () => {
  const view = await mountDock({ approvalOf: (message: Message) => message.approval, decide: calls.decideWrites })
  reply(view, 'a1')
  await settle()
  await ask(view, 'And then?')
  view.engine.store.update('conversation', 'a1', { streaming: false, approval: { status: 'pending', writes: [{ title: 'Delete order 1042', danger: true }] } })
  await settle()
  expect(questions(view)).not.toContain('And then?')
  named(view, 'Send now')!.click()
  await settle()
  expect(questions(view)).toContain('And then?')
})

test('a plan ends when the conversation it came from is no longer there', async () => {
  const running: boolean[] = []
  const plan = { goal: 'Show it', steps: [{ kind: 'pause' as const, target: { selector: 'textarea' }, say: 'Have a look' }] }
  const view = await mountDock({ planOf: (message: Message) => (message.id === 'msg-2' ? plan : undefined), onRunning: (now: boolean) => running.push(now) })
  named(view, 'Do it')!.click()
  await settle()
  for (const { id } of [...view.engine.store.tables.conversation]) view.engine.store.remove('conversation', id)
  await settle()
  expect(running).toEqual([true, false])
  expect(view.root.querySelector('.ui-agent-dock__strip')).toBeNull()
})

test('a draft belongs to its conversation, also where one read brings them all', async () => {
  const id = shallowRef('today')
  const view = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, conversationId: id.value }))
  await settle()
  field(view).value = 'half a sentence'
  field(view).dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
  id.value = 'yesterday'
  await settle()
  expect(field(view).value).toBe('')
  id.value = 'today'
  await settle()
  expect(field(view).value).toBe('half a sentence')
  sessionStorage.clear()
})

test('one starter at a time; a refused one holds what was typed after it, until the person sends that by hand', async () => {
  const view = await mountDock({ suggestions: ['Which orders are overdue?', 'Who is on hold?'] }, true)
  let refuse = (_: unknown) => {}
  const sent = answer(view, 'sendMessage', () => new Promise((_, reject) => { refuse = reject }))
  named(view, 'Which orders are overdue?')!.click()
  await settle()
  expect(named(view, 'Who is on hold?')?.disabled).toBe(true)
  named(view, 'Who is on hold?')!.click()
  await ask(view, 'And since when?')
  refuse(new ApiError(429, { code: 'conflict', message: 'Too many questions at once.' }))
  await settle()
  expect(sent).toHaveLength(1)
  expect(alert(view)).toBe('Too many questions at once.')
  expect(view.root.querySelector('.ui-composer__waiting')?.textContent).toContain('And since when?')
  answer(view, 'sendMessage', async () => undefined)
  named(view, 'Send now')!.click()
  await settle()
  expect(view.root.querySelector('.ui-composer__waiting')).toBeNull()
})

test('a question typed while an answer is written once more waits for it', async () => {
  const view = await mountDock({ retry })
  answer(view, 'retryAnswer', async () => undefined)
  const sent = answer(view, 'sendMessage', async () => undefined)
  named(view, 'Answer again')!.click()
  await ask(view, 'And since when?')
  expect(sent).toHaveLength(0)
  view.engine.store.update('conversation', 'msg-2', { text: '', streaming: true })
  await settle()
  expect(sent).toHaveLength(0)
  finish(view, 'msg-2')
  await settle()
  expect(sent.map((body) => (body as { text: string }).text)).toEqual(['And since when?'])
})

test('a plan ends when its answer is written once more, and how one ended is told', async () => {
  const told: unknown[][] = []
  const plan = { goal: 'Show it', steps: [{ kind: 'pause' as const, target: { selector: 'textarea' }, say: 'Have a look' }] }
  const view = await mountDock({ retry, planOf: (message: Message) => (message.id === 'msg-2' ? plan : undefined), onRunning: (...how: unknown[]) => told.push(how) })
  answer(view, 'retryAnswer', async () => undefined)
  named(view, 'Do it')!.click()
  await settle()
  named(view, 'Answer again')!.click()
  await settle()
  expect(told).toEqual([[true, undefined], [false, 'stopped']])
  expect(view.root.querySelector('.ui-agent-dock__strip')).toBeNull()
  expect(named(view, 'Continue')).toBeUndefined()
})

test('the empty thread says what the page hands in', async () => {
  expect((await mountDock({ hint: 'Ask about customers and orders.' }, true)).root.querySelector('.ui-agent-dock__hint')?.textContent).toBe('Ask about customers and orders.')
})
