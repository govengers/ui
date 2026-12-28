// AgentDock mounted (D69, D98): what it asks of the server and how often, and where the focus goes.
// What an answer shows is in AgentAnswer.mounted.test.ts, how the thread scrolls in MessageList's tests.
import { afterEach, expect, spyOn, test } from 'bun:test'
import { shallowRef, type Component } from 'vue'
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
  const offered = () => [...view.root.querySelectorAll<HTMLButtonElement>('.ui-agent-dock__suggestion')]
  expect(offered().map(one => one.textContent)).toEqual(['One?', 'Two?', 'Three?'])
  field(view).value = 'half a thought'
  field(view).dispatchEvent(new Event('input', { bubbles: true }))
  let refused = true
  const sent = answer(view, 'sendMessage', async () => { if (refused) throw new ApiError(409, { code: 'conflict', message: 'Try again.' }) })
  offered()[1]?.click()
  await settle()
  expect(alert(view)).toBe('Try again.')
  refused = false
  offered()[1]?.click()
  offered()[1]?.click()
  await settle()
  offered()[0]?.click()
  await settle()
  expect(sent).toEqual([{ text: 'Two?', mode: 'chat' }, { text: 'Two?', mode: 'chat' }])
  expect(field(view).value).toBe('half a thought')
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
