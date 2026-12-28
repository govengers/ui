// FeedbackCapture mounted (D69): what the dialog shows is what is sent, no more; an empty report is
// refused at its field; one written without a connection is kept and goes when there is one.
import { afterEach, expect, test } from 'bun:test'
import { ref, type Component } from 'vue'
import { createLivePair } from '../../../demo/src/api/runtime'
import { calls } from '../../../demo/src/fake/api'
import { mount, settle } from '../../../scripts/test/mount'
import { toasts } from '../../Toast/toast'
import FeedbackCapture from './FeedbackCapture.vue'
import type { FeedbackBuffer, FeedbackReport } from './feedback'

const buffer: FeedbackBuffer = {
  entries: () => [
    { kind: 'request', at: 'x', method: 'PATCH', url: 'https://app.example/api/customers/7', status: 500, error: null, ms: 40 },
    { kind: 'console', level: 'error', at: 'x', text: 'Saving failed' },
  ],
  push: () => undefined, clear: () => undefined, uninstall: () => undefined,
}
const online = (now: boolean): void => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: now }) }
afterEach(() => { online(true); toasts.length = 0 })

/** The dialog opened, on a pair that keeps the body of every report; `network.down`: no answer. */
async function opened(props: Record<string, unknown> = {}) {
  const open = ref(true)
  const sent: FeedbackReport[] = []
  const network = { down: false }
  const view = mount(FeedbackCapture as Component, () => ({ 'modelValue': open.value, 'onUpdate:modelValue': (now: boolean) => { open.value = now }, 'send': calls.createFeedback, buffer, ...props }))
  view.pair.value = createLivePair({
    identity: () => 'test:ada',
    client: { baseURL: '/api/v1', fetch: (async (_: unknown, init?: RequestInit) => {
      if (network.down) throw new TypeError('Failed to fetch')
      sent.push(JSON.parse(String(init?.body)) as FeedbackReport)
      return Response.json({ id: 'f-1', createdAt: 'x' }, { status: 201 })
    }) as unknown as typeof fetch },
    connection: { url: 'ws://fake/api/v1/socket', WebSocket: view.engine.WebSocket },
  })
  await settle()
  const field = () => view.root.querySelector<HTMLTextAreaElement>('textarea[name=text]')!
  const press = (name: string): void => {
    const button = [...view.root.querySelectorAll<HTMLElement>('button, summary')].find((one) => [one.textContent?.trim(), one.getAttribute('aria-label')].includes(name))
    if (!button) throw new Error(`no ${name}`)
    button.click()
  }
  const write = async (text: string): Promise<void> => {
    field().value = text
    field().dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
  }
  return { view, open, sent, network, field, press, write }
}

test('a report goes with its details, says thank you with its number, and leaves an empty form', async () => {
  const { open, sent, press, write, field, view } = await opened({ receipt: (answer: { id: string }) => `FB-${answer.id}`, prefill: { type: 'bug', about: 'The customer was not saved' } })
  expect(view.root.textContent).toContain('1 error message, 1 failed request')
  await write('  It does not save.  ')
  press('Send report')
  await settle()
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({ type: 'bug', text: 'It does not save.', severity: 'medium', about: 'The customer was not saved' })
  expect(sent[0]!.entries).toHaveLength(2)
  expect(open.value).toBe(false)
  expect(toasts.map(({ message }) => message)).toEqual(['Thank you. Your report is FB-f-1.'])
  open.value = true
  await settle()
  expect(field().value).toBe('')
  expect(view.root.textContent).not.toContain('Tell us in a sentence')
})

test('without words nothing is sent, and the field says so', async () => {
  const { open, sent, press, view } = await opened()
  press('Send report')
  await settle()
  expect(sent).toEqual([])
  expect(open.value).toBe(true)
  expect(view.root.textContent).toContain('Tell us in a sentence or two.')
})

test('what is left out is not sent, one line of it or all', async () => {
  const { sent, press, write, view } = await opened()
  await write('x')
  view.root.querySelectorAll<HTMLElement>('.ui-feedback-details li button')[1]!.click()
  await settle(1)
  expect(view.root.textContent).toContain('Goes along: the page and your browser, 1 error message.')
  press('Send report')
  await settle()
  expect(sent[0]!.entries.map(({ kind }) => kind)).toEqual(['console'])
  expect(sent[0]!.environment).not.toBeNull()
})

test('an idea takes no error log along unless somebody asks for it, and no severity', async () => {
  const { sent, press, write, view } = await opened({ prefill: { type: 'idea' } })
  expect(view.root.textContent).toContain('What would help you?')
  await write('Dark rows')
  press('Send report')
  await settle()
  expect(sent[0]).toMatchObject({ type: 'idea', severity: null, environment: null, entries: [] })
})

test('written without a connection it is kept, and goes when there is one', async () => {
  const { open, sent, network, press, write } = await opened()
  network.down = true
  online(false)
  await write('The network is gone')
  press('Send report')
  await settle()
  expect(open.value).toBe(false)
  expect(toasts.map(({ message }) => message)).toEqual(['Your report is kept'])
  network.down = false
  online(true)
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(sent.map(({ text }) => text)).toEqual(['The network is gone'])
  expect(toasts.map(({ message }) => message)).toEqual(['Thank you. Your report arrived.'])
})

test('a server that fails keeps the dialog and the words', async () => {
  const { open, network, press, write, field, view } = await opened()
  network.down = true
  await write('Still here')
  press('Send report')
  await settle()
  expect(open.value).toBe(true)
  expect(field().value).toBe('Still here')
  expect(view.root.querySelector('[role=alert]')?.textContent?.trim()).toBeTruthy()
})
