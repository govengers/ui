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
  expect(toasts.map(({ message }) => message)).toEqual(['Thank you. Your report number is FB-f-1.'])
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
  expect(view.root.textContent).toContain('Includes the page and your browser, 1 error message.')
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
  expect(toasts.map(({ message }) => message)).toEqual(['Your report will be sent later'])
  network.down = false
  online(true)
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(sent.map(({ text }) => text)).toEqual(['The network is gone'])
  expect(toasts.map(({ message }) => message)).toEqual(['Thank you. We have your report.'])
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

/** jsdom has neither a decoder nor a canvas: a picture "painted" here says how many places are black on it. */
function painter(): { works: boolean; back: () => void } {
  const globals = globalThis as Record<string, unknown>
  const canvas = Object.getPrototypeOf(document.createElement('canvas')) as Record<string, unknown>
  const [Image, getContext, toDataURL] = [globals.Image, canvas.getContext, canvas.toDataURL]
  let black = 0
  const state = { works: true, back: () => { globals.Image = Image; Object.assign(canvas, { getContext, toDataURL }) } }
  globals.Image = class { decode = async (): Promise<void> => { black = 0; if (!state.works) throw new Error('broken') } }
  Object.assign(canvas, { getContext: () => ({ drawImage: () => undefined, fillRect: () => { black += 1 } }), toDataURL: () => `data:image/jpeg,${black}` })
  return state
}

test('what was covered stays covered however the picture is closed, and what could not be covered is not shown black', async () => {
  const paint = painter()
  try {
    const { sent, press, write, view } = await opened({ screenshot: async () => 'data:image/png,plain' })
    const layer = (): HTMLElement => view.root.querySelector<HTMLElement>('.ui-feedback-shot__large')!
    const enter = async (): Promise<void> => { layer().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await settle(1) }
    press('Hide details')
    await settle(1)
    await enter()
    await enter()
    expect(view.root.textContent).toContain('2 areas hidden')
    paint.works = false
    await enter()
    await settle(1)
    expect(view.root.querySelectorAll('.ui-feedback-shot__place')).toHaveLength(2)
    expect(view.root.textContent).toContain('This could not be hidden')
    // Closed by the X, never by Done; left out and added again, it is as black as it was.
    // The X of the picture, not that of the whole question, which stands before it and has the same name.
    layer().closest('dialog')!.querySelector<HTMLElement>('.ui-dialog__close')!.click()
    await settle()
    press('Remove')
    await settle()
    expect((document.activeElement as HTMLElement).textContent?.trim()).toBe('Add the picture of the page')
    press('Add the picture of the page')
    await settle(1)
    expect(view.root.textContent).toContain('2 areas hidden')
    await write('A name was wrong')
    press('Send report')
    await settle()
    expect(sent[0]!.screenshot).toBe('data:image/jpeg,2')
  } finally {
    paint.back()
  }
})

test('while a report waits for a connection the browser asks before the tab is closed', async () => {
  const { network, press, write } = await opened()
  const asks = async (): Promise<boolean> => { await settle(1); const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented }
  expect(await asks()).toBe(false)
  network.down = true
  online(false)
  await write('Kept')
  press('Send report')
  await settle()
  expect(await asks()).toBe(true)
  network.down = false
  online(true)
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(await asks()).toBe(false)
})
