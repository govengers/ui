// AgentApproval mounted (D69, D111): alone against a call the test answers, then in the dock
// against the fake engine, which stores the write and runs it.
import { expect, test } from 'bun:test'
import { shallowRef, type Component } from 'vue'
import { ApiError, type LiveConnection } from '../../../demo/src/api/runtime'
import { startFakeAgent } from '../../../demo/src/fake/agent'
import { calls, live, type Message } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import { unread } from '../../steady'
import AgentApproval from './AgentApproval.vue'
import AgentDock from './AgentDock.vue'
import type { AgentApproval as Approval } from './approval'

const pending: Approval = {
  status: 'pending',
  writes: [
    { title: 'Set the note of Initech', details: [{ label: 'Note', value: 'Line one\n  line two' }] },
    { title: 'Delete order 1042', danger: true },
  ],
}

const buttons = (view: Mounted) => [...view.root.querySelectorAll<HTMLButtonElement>('.ui-decision-card__foot button')]
const button = (view: Mounted, label: string) => buttons(view).find(candidate => candidate.textContent?.trim() === label) as HTMLButtonElement
/** One of the writes cannot be undone: it asks once more. */
async function pressTwice(view: Mounted, label: string): Promise<void> {
  button(view, label).click()
  await new Promise((resolve) => setTimeout(resolve, unread + 100))
  button(view, label).click()
}
const decided = (view: Mounted) => view.root.querySelector<HTMLElement>('.ui-decision-card__result')

/** The card alone; the call waits for `answer`, and `sent` keeps what was called. */
async function mountCard(withCall = true) {
  const approval = shallowRef<Approval>(pending)
  const view = mount(AgentApproval as Component, () => ({ id: 'msg-9', approval: approval.value, ...(withCall ? { decide: calls.decideWrites } : {}) }))
  const sent: unknown[] = []
  let answer: { resolve(): void; reject(error: Error): void } = { resolve: () => undefined, reject: () => undefined }
  view.pair.value.connection.call = ((target: { name: string }, parameters: unknown, body: unknown) => {
    sent.push([target.name, parameters, body])
    return new Promise<void>((resolve, reject) => { answer = { resolve, reject } })
  }) as unknown as LiveConnection['call']
  await settle() // Vue drops a click in the millisecond its listener was attached
  return { view, approval, sent, accept: () => answer.resolve(), refuse: (error: Error) => answer.reject(error) }
}

test('a pending approval shows every write with its exact values and takes no focus', async () => {
  const { view } = await mountCard()
  expect(document.getElementById(view.root.querySelector('[role="group"]')!.getAttribute('aria-labelledby')!)?.textContent).toBe('Delete order 1042 and 1 more?')
  expect([...view.root.querySelectorAll('li > p')].map(write => write.textContent)).toEqual(['Set the note of Initech', 'Delete order 1042Cannot be undone'])
  expect(view.root.querySelector('dt')?.textContent).toBe('Note')
  expect(view.root.querySelector('dd')?.textContent).toBe('Line one\n  line two')
  expect(view.root.querySelector('details')).toBeNull() // nothing to approve is folded away
  expect(document.activeElement).toBe(document.body)
  expect(button(view, 'Decline').dataset['action']).toBe('decideWrites')
  expect(button(view, 'Delete order 1042 and 1 more').dataset['action']).toBeUndefined()
  expect(button(view, 'Delete order 1042 and 1 more').dataset['variant']).toBe('danger')
})

test('several changes that can all be undone are counted', async () => {
  const { view, approval } = await mountCard()
  approval.value = { ...pending, writes: [pending.writes[0]!, { title: 'Set the city of Initech' }] }
  await settle()
  expect(button(view, 'Apply 2 changes').dataset['variant']).toBe('primary')
})

test('without a call there is nothing to press', async () => {
  expect(buttons((await mountCard(false)).view)).toEqual([])
})

test('an answer goes out once and waits for the push, which moves the focus to the decision', async () => {
  const { view, approval, sent, accept } = await mountCard()
  await pressTwice(view, 'Delete order 1042 and 1 more')
  await settle()
  expect(sent).toEqual([['decideWrites', { id: 'msg-9' }, { confirm: true }]])
  expect(button(view, 'Delete order 1042 and 1 more').getAttribute('aria-busy')).toBe('true')
  expect(button(view, 'Back').getAttribute('aria-disabled')).toBe('true') // it keeps the focus it has
  accept()
  await settle()
  button(view, 'Delete order 1042 and 1 more').click() // accepted, not decided yet: still busy
  await settle()
  expect(sent).toHaveLength(1)
  expect(decided(view)).toBeNull()

  approval.value = { ...pending, status: 'approved', by: 'Ada', decidedAt: new Date().toISOString() }
  await settle()
  expect(decided(view)?.textContent).toContain('Approved by Ada')
  expect(document.activeElement).toBe(decided(view))
  expect(buttons(view)).toEqual([])
  expect(view.root.querySelector('dd')?.textContent).toBe('Line one\n  line two') // still there, under the answer
})

test('Decline sends the other answer; a reader who went on keeps the focus', async () => {
  const { view, approval, sent, accept } = await mountCard()
  const elsewhere = document.createElement('input')
  document.body.append(elsewhere)
  button(view, 'Decline').click()
  accept()
  elsewhere.focus()
  approval.value = { ...pending, status: 'declined' }
  await settle()
  expect(sent).toEqual([['decideWrites', { id: 'msg-9' }, { confirm: false }]])
  expect(decided(view)?.textContent?.trim()).toStartWith('Declined')
  expect(document.activeElement).toBe(elsewhere)
})

test('a decision made elsewhere shows and moves no focus', async () => {
  const { view, approval } = await mountCard()
  approval.value = { ...pending, status: 'approved' }
  await settle()
  expect(decided(view)?.textContent?.trim()).toStartWith('Approved')
  expect(document.activeElement).toBe(document.body)
})

test('a refused call says why and leaves the approval pending', async () => {
  const { view, sent, refuse } = await mountCard()
  await pressTwice(view, 'Delete order 1042 and 1 more')
  refuse(new ApiError(403, { code: 'forbidden', message: 'You may not delete orders.' }))
  await settle()
  expect(view.root.querySelector('[role="alert"]')?.textContent).toContain('You may not delete orders.')
  expect(decided(view)).toBeNull()
  button(view, 'Delete order 1042 and 1 more').click()
  await settle()
  expect(sent).toHaveLength(2)
  expect(view.root.querySelector('[role="alert"]')).toBeNull()
})

test('a refusal that comes after the decision says nothing', async () => {
  const { view, approval, refuse } = await mountCard()
  await pressTwice(view, 'Delete order 1042 and 1 more')
  approval.value = { ...pending, status: 'approved' }
  await settle()
  refuse(new Error('No answer from the server.'))
  await settle()
  expect(decided(view)?.textContent?.trim()).toStartWith('Approved')
  expect(view.root.querySelector('[role="alert"]')).toBeNull()
})

test('in the dock: the request is said once, the stored write runs on approval and only once', async () => {
  const view = mount(AgentDock as Component, () => ({ conversation: live.conversation, send: calls.sendMessage, approvalOf: (message: Message) => message.approval, decide: calls.decideWrites }))
  await settle()
  const { store } = view.engine
  const customer = store.tables.customers[0]!
  const stop = startFakeAgent(store, { delay: 1, interval: 1 })
  store.insert('conversation', { id: 'ask', role: 'user', text: `delete customer ${customer.name}`, createdAt: new Date().toISOString() })
  await new Promise(resolve => setTimeout(resolve, 20))
  await settle()
  stop()
  const [answers, status] = ['.ui-messages > [aria-live="polite"]', '.ui-agent-dock > [aria-live="polite"]'].map(region => view.root.querySelector(region))
  expect(answers?.textContent).toBe('This deletes the customer for everyone, with all of their orders and notes. Check it first.')
  expect(status?.textContent).toBe(`Needs your approval: Delete customer ${customer.name}`)
  expect(store.tables.customers).toContain(customer)
  store.insert('conversation', { id: 'next', role: 'agent', text: 'I wait.', createdAt: new Date().toISOString() })
  await settle()
  expect(answers?.textContent).toBe('I wait.')
  expect(status?.textContent).toBe(`Needs your approval: Delete customer ${customer.name}`) // still pending: the same words, not said again
  await pressTwice(view, `Delete customer ${customer.name}`)
  await settle()
  expect(store.tables.customers.some(row => row.id === customer.id)).toBe(false)
  expect(decided(view)?.textContent).toContain(`Approved by ${store.tables.users[0]!.name}`)
  const id = store.tables.conversation.find(message => message.approval)!.id
  const again = view.pair.value.connection.call(calls.decideWrites, { id }, { confirm: true })
  expect(await again.catch((error: unknown) => (error as ApiError).code)).toBe('conflict')
})

test('once it is decided the title names first what cannot be undone', async () => {
  const { view, approval } = await mountCard()
  approval.value = { ...pending, status: 'declined' }
  await settle()
  expect(document.getElementById(view.root.querySelector('[role="group"]')!.getAttribute('aria-labelledby')!)?.textContent).toContain('Delete order 1042')
})
