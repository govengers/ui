// FeedbackCapture mounted (D69): what the dialog shows is what is sent, no more; an empty report is
// refused at its field; one written without a connection is kept and goes when there is one.
import { afterEach, expect, test } from 'bun:test'
import { h, ref, shallowRef, type Component } from 'vue'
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
  /** The page it stands on is there. */
  const there = ref(true)
  const sent: FeedbackReport[] = []
  /** The Idempotency-Key of every try. */
  const keys: string[] = []
  const network: { down: boolean; refuses: number; says?: object; slow?: Promise<void> } = { down: false, refuses: 0 }
  const more = shallowRef(props)
  const view = mount(((given: Record<string, unknown>) => (there.value ? h(FeedbackCapture as Component, given) : null)) as Component, () => ({ 'modelValue': open.value, 'onUpdate:modelValue': (now: boolean) => { open.value = now }, 'send': calls.createFeedback, buffer, ...more.value }))
  view.pair.value = createLivePair({
    identity: () => 'test:ada',
    client: { baseURL: '/api/v1', fetch: (async (_: unknown, init?: RequestInit) => {
      keys.push((init!.headers as Record<string, string>)['Idempotency-Key']!)
      if (network.down) throw new TypeError('Failed to fetch')
      // Like the one of the browser: given up, it ends with the reason.
      if (network.slow) await Promise.race([network.slow, new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason as Error)))])
      if (network.refuses) return Response.json(network.says ?? { code: 'too_large' }, { status: network.refuses })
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
  return { view, open, there, sent, keys, network, more, field, press, write }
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
    press('Hide private details')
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
    expect((document.activeElement as HTMLElement).textContent?.trim()).toBe('Add the screenshot again')
    press('Add the screenshot again')
    await settle(1)
    expect(view.root.textContent).toContain('2 areas hidden')
    // One place was to be hidden and is not: the report does not go before that is settled, and the picture says so.
    await write('A name was wrong')
    press('Send report')
    await settle()
    expect(sent).toEqual([])
    expect(view.root.querySelector('.ui-feedback-shot__failed')!.textContent).toContain('not ready to send')
    expect((document.activeElement as HTMLElement).textContent?.trim()).toBe('Hide private details')
    paint.works = true
    press('Hide private details')
    await settle(1)
    await enter()
    press('Send report')
    await settle()
    expect(sent[0]!.screenshot).toBe('data:image/jpeg,3')
  } finally {
    paint.back()
  }
})

test('what was to be hidden and is not stays with the draft: it does not go from another page either', async () => {
  const paint = painter()
  try {
    const { sent, there, press, write, view } = await opened({ screenshot: async () => 'data:image/png,plain' })
    const enter = (): void => { view.root.querySelector<HTMLElement>('.ui-feedback-shot__large')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) }
    const leave = async (): Promise<void> => { there.value = false; await settle(); there.value = true; await settle() }
    await write('A name was wrong')
    press('Hide private details')
    await settle(1)
    paint.works = false
    enter()
    await settle(1)
    await leave()
    expect(view.root.querySelector('.ui-feedback-shot__failed')!.textContent).toContain('not ready to send')
    press('Send report')
    await settle()
    expect(sent).toEqual([])
    paint.works = true
    press('Hide private details')
    await settle(1)
    // The page is left before it is painted: nobody knows whether it would have been.
    enter()
    await leave()
    press('Send report')
    await settle()
    expect(sent).toEqual([])
    press('Hide private details')
    await settle(1)
    enter()
    await settle(1)
    expect(view.root.querySelector('.ui-feedback-shot__failed')).toBeNull()
    press('Send report')
    await settle()
    expect(sent.map(({ screenshot }) => screenshot)).toEqual(['data:image/jpeg,1'])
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

test('a report that was begun is there again as it was left, and can be begun anew', async () => {
  const { open, more, sent, press, write, field, view } = await opened()
  view.root.querySelectorAll<HTMLElement>('.ui-feedback-details li button')[1]!.click()
  await write('The list')
  open.value = false
  await settle()
  more.value = { buffer: { ...buffer, entries: () => [] } }
  open.value = true
  await settle()
  expect(field().value).toBe('The list')
  expect(view.root.textContent).toContain('We kept your draft.')
  expect(view.root.textContent).toContain('Includes the page and your browser, 1 error message.')
  press('Start over')
  await settle()
  expect([field().value, document.activeElement === field()]).toEqual(['', true])
  expect(view.root.textContent).not.toContain('We kept your draft')
  await write('Another one')
  press('Send report')
  await settle()
  expect(sent[0]!.entries).toEqual([])
})

test('a sentence that only stood there does not go along with the next error', async () => {
  const { open, more, field, view } = await opened({ prefill: { text: 'The invoice was not saved.', about: 'Error 1' } })
  expect(field().value).toBe('The invoice was not saved.')
  open.value = false
  await settle()
  more.value = { prefill: { text: 'The customer was not saved.', about: 'Error 2' } }
  open.value = true
  await settle()
  expect(field().value).toBe('The customer was not saved.')
  expect(view.root.textContent).toContain('About: Error 2')
  expect(view.root.textContent).not.toContain('We kept your draft')
})

/** The severity that is chosen, by its label. */
const severity = (root: HTMLElement): string | undefined => root.querySelector<HTMLInputElement>('input[name=severity]:checked')?.value

test('about another error it is another report, and the one that was begun waits', async () => {
  const { open, more, sent, field, press, write, view } = await opened({ prefill: { about: 'Error 1' } })
  await write('The first')
  view.root.querySelector<HTMLInputElement>('input[name=severity][value=critical]')!.click()
  await settle()
  expect(severity(view.root)).toBe('critical')
  open.value = false
  await settle()
  more.value = { prefill: { about: 'Error 2' } }
  open.value = true
  await settle()
  expect([field().value, severity(view.root)]).toEqual(['', 'medium'])
  expect(view.root.textContent).toContain('About: Error 2')
  await write('The second')
  press('Send report')
  await settle()
  expect(sent[0]).toMatchObject({ text: 'The second', severity: 'medium', about: 'Error 2' })
  // Opened for nothing in particular it finds what waits.
  more.value = {}
  open.value = true
  await settle()
  expect([field().value, severity(view.root)]).toEqual(['The first', 'critical'])
  expect(view.root.textContent).toContain('About: Error 1')
})

test('what the server says about the text stands at the text', async () => {
  const { network, press, write, view } = await opened()
  network.refuses = 422
  network.says = { code: 'validation_failed', message: 'x', fields: { text: 'At most 4000 characters.' } }
  await write('Much too long')
  press('Send report')
  await settle()
  expect(view.root.textContent).not.toContain('Tell us in a sentence')
  expect(view.root.querySelector('.ui-field__error')!.textContent).toContain('At most 4000 characters.')
})

test('sent again because no answer came, it is the same report; with other words it is another', async () => {
  const { network, keys, press, write } = await opened()
  network.down = true
  await write('Once')
  press('Send report')
  await settle()
  press('Send report')
  await settle()
  await write('Once more')
  press('Send report')
  await settle()
  expect(keys).toHaveLength(3)
  expect([keys[0] === keys[1], keys[1] === keys[2]]).toEqual([true, false])
})

test('no answer, and the page is left: sent again from the next one it is the same report', async () => {
  const { there, sent, network, keys, press, write, field } = await opened()
  network.down = true
  await write('Once')
  press('Send report')
  await settle()
  there.value = false
  await settle()
  there.value = true
  await settle()
  expect(field().value).toBe('Once')
  network.down = false
  press('Send report')
  await settle()
  expect([sent.length, new Set(keys).size]).toEqual([1, 1])
})

test('a server that says nothing holds nobody: after a while the form is free again, with everything in it', async () => {
  const { timeout } = AbortSignal
  const giveUp = new AbortController()
  AbortSignal.timeout = () => giveUp.signal
  try {
    const { open, network, press, write, field, view } = await opened()
    network.slow = new Promise(() => undefined)
    await write('Hanging')
    press('Send report')
    await settle()
    expect(view.root.querySelector('.ui-feedback__body')!.hasAttribute('inert')).toBe(true)
    giveUp.abort(new DOMException('too long', 'TimeoutError'))
    await settle()
    expect(view.root.querySelector('.ui-feedback__body')!.hasAttribute('inert')).toBe(false)
    expect([open.value, field().value]).toEqual([true, 'Hanging'])
    expect(view.root.querySelector('.ui-dialog__error')!.textContent).toContain('did not answer')
  } finally {
    AbortSignal.timeout = timeout
  }
})

test('what the server says about another field stands there, too, and never nowhere', async () => {
  const { network, press, write, view } = await opened()
  await write('It does not save')
  for (const [name, place] of [['severity', '.ui-field__error'], ['technical', '.ui-checkbox__error'], ['type', '.ui-dialog__error']] as const) {
    network.refuses = 422
    network.says = { code: 'validation_failed', message: 'x', fields: { [name]: `Not this ${name}.` } }
    press('Send report')
    await settle()
    expect(view.root.querySelector(place)?.textContent).toContain(`Not this ${name}.`)
  }
})

test('one press on Start over is taken back with one press', async () => {
  let shot = 1
  const { sent, press, write, field, view } = await opened({ inline: true, screenshot: async () => `data:image/jpeg,${shot++}` })
  await write('Twenty minutes of work')
  view.root.querySelector<HTMLInputElement>('input[name=severity][value=high]')!.click()
  await settle()
  press('Start over')
  await settle()
  expect([field().value, severity(view.root)]).toEqual(['', 'medium'])
  expect(toasts.map(({ message, action }) => [message, action?.label])).toEqual([['Draft discarded', 'Undo']])
  toasts[0]!.action!.run()
  await settle()
  expect([field().value, severity(view.root)]).toEqual(['Twenty minutes of work', 'high'])
  press('Send report')
  await settle()
  expect(sent.map(({ text, screenshot }) => [text, screenshot])).toEqual([['Twenty minutes of work', 'data:image/jpeg,1']])
})

test('one that was kept and is refused comes back into the form', async () => {
  const { open, network, keys, press, write, field } = await opened()
  network.down = true
  online(false)
  await write('Too much of it')
  press('Send report')
  await settle()
  network.down = false
  network.refuses = 413
  online(true)
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(keys[0]).toBe(keys[1])
  expect(toasts.map(({ message, action }) => [message, action?.label])).toEqual([['Your report was not sent', 'Open the report']])
  toasts[0]!.action!.run()
  await settle()
  expect([open.value, field().value]).toEqual([true, 'Too much of it'])
})

/** A report that was written without a connection, and that the server does not take. */
async function refused(props: Record<string, unknown> = {}) {
  const all = await opened(props)
  all.network.down = true
  online(false)
  await all.write('Too much of it')
  all.press('Send report')
  await settle()
  return { ...all, async answered() {
    all.network.down = false
    all.network.refuses = 413
    online(true)
    window.dispatchEvent(new Event('online'))
    await settle()
    all.network.refuses = 0
  } }
}

test('one that comes back does not mix with the one that was begun meanwhile: two reports stay two', async () => {
  const { open, sent, press, write, field, view, answered } = await refused()
  open.value = true
  await settle()
  await write('Another one')
  open.value = false
  await answered()
  toasts[0]!.action!.run()
  await settle()
  expect(field().value).toBe('Too much of it')
  press('Send report')
  await settle()
  expect([open.value, sent.map(({ text }) => text)]).toEqual([false, ['Too much of it']])
  open.value = true
  await settle()
  expect(field().value).toBe('Another one')
  expect(view.root.textContent).toContain('We kept your draft.')
  press('Start over')
  await settle()
  open.value = false
  await settle()
  open.value = true
  await settle()
  expect(field().value).toBe('')
})

test('the page was left: the one that was refused opens in a form that is there, or in the next', async () => {
  const { open, there, field, answered } = await refused()
  there.value = false
  await answered()
  expect(toasts.map(({ detail, action }) => [detail?.includes('Your draft is kept.'), action])).toEqual([[true, undefined]])
  there.value = true
  await settle()
  open.value = true
  await settle()
  expect(field().value).toBe('Too much of it')
})

test('begun, and the page was left: the next form has it, but not the one of somebody else', async () => {
  const { there, view, write, field } = await opened()
  await write('By Ada')
  there.value = false
  await settle()
  there.value = true
  await settle()
  expect(field().value).toBe('By Ada')
  const ada = view.pair.value
  view.pair.value = view.pairFor('test:bob')
  await settle()
  expect(field().value).toBe('')
  view.pair.value = ada
  there.value = false
  await settle()
  there.value = true
  await settle()
  expect(field().value).toBe('By Ada')
})

test('the server is busy for too long: whether the Toast is closed or not, the report is kept, and goes once', async () => {
  const { open, there, sent, network, keys, press, write, field } = await opened()
  let answer!: () => void
  network.slow = new Promise((resolve) => { answer = resolve })
  network.refuses = 503
  await write('Kept')
  press('Send report')
  await settle(1)
  there.value = false
  await settle(1)
  answer()
  await settle()
  expect(toasts.map(({ detail, action }) => [detail?.includes('Your draft is kept.'), action?.label])).toEqual([[true, 'Retry']])
  const { run } = toasts[0]!.action!
  open.value = false
  there.value = true
  await settle()
  open.value = true
  await settle()
  // It stands in the form again: from the Toast it would go a second time.
  expect([field().value, toasts.length]).toEqual(['Kept', 0])
  network.refuses = 0
  run()
  await settle()
  expect(sent).toEqual([])
  press('Send report')
  await settle()
  expect([sent.length, new Set(keys).size]).toEqual([1, 1])
})

test('the page is left while a report goes: refused, it is not lost', async () => {
  const { there, network, write, press, field } = await opened()
  let answer!: () => void
  network.slow = new Promise((resolve) => { answer = resolve })
  network.refuses = 413
  await write('On its way')
  press('Send report')
  await settle(1)
  there.value = false
  await settle(1)
  answer()
  await settle()
  expect(toasts.map(({ message }) => message)).toEqual(['Your report was not sent'])
  there.value = true
  await settle()
  expect(field().value).toBe('On its way')
})

test('started over in the page, nothing goes before the new picture is there', async () => {
  let shot = 1
  let taken = Promise.resolve()
  const { sent, press, write, view } = await opened({ inline: true, screenshot: async () => { await taken; return `data:image/jpeg,${shot}` } })
  const over = () => [...view.root.querySelectorAll('button')].filter((one) => one.textContent?.trim() === 'Start over')
  // Nothing is begun: there is nothing to start over.
  expect(over().map((one) => one.disabled)).toEqual([true])
  await write('First')
  expect(over().map((one) => one.disabled)).toEqual([false])
  let done!: () => void
  taken = new Promise((resolve) => { done = resolve })
  shot = 2
  press('Start over')
  await settle()
  await write('Second')
  press('Send report')
  await settle()
  expect(sent).toEqual([])
  done()
  await settle()
  expect(sent.map(({ text, screenshot }) => [text, screenshot])).toEqual([['Second', 'data:image/jpeg,2']])
})

test('while it goes nothing in it can be changed', async () => {
  const { network, press, write, view } = await opened()
  let answer!: () => void
  network.slow = new Promise((resolve) => { answer = resolve })
  await write('Slow')
  press('Send report')
  await settle(1)
  expect(view.root.querySelector('.ui-feedback__body')!.hasAttribute('inert')).toBe(true)
  answer()
  await settle()
  expect(view.root.querySelector('.ui-feedback__body')!.hasAttribute('inert')).toBe(false)
})
