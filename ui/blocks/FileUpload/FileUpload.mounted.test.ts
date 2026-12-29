// FileUpload mounted (D69): the file's row, pushed before the upload's answer, never shows twice;
// a failed upload offers Retry unless the server refused the file (D99); it can be stopped; what cannot
// be taken is said before anything is sent; files are dropped anywhere and pasted.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, shallowRef, type Component } from 'vue'
import { createLivePair } from '../../../demo/src/api/runtime'
import { live, uploads } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import Field from '../../Field/Field.vue'
import { toasts } from '../../Toast/toast'
import { provideUndo, type Undo } from '../../undo'
import FileUpload from './FileUpload.vue'

let view: Mounted | undefined
/** Answers the uploads a test leaves open: one that is still on its way holds the tab, also of the next test. */
const open: (() => void)[] = []
afterEach(async () => {
  view?.unmount()
  view = undefined
  for (let round = 0; round < 10 && open.length > 0; round++) {
    for (const answer of open.splice(0)) answer()
    await settle(1)
  }
  toasts.splice(0)
})

type Uploader = { add(files: Iterable<File>): void }

/**
 * Mounts FileUpload on a pair whose network can be down: then a request gets no answer, as
 * offline. Up, the answer reaches the client a few turns after the row's push, as over a network.
 * `keys` holds the Idempotency-Key of every upload sent, down or up.
 */
async function mountUpload(props: Record<string, unknown>): Promise<{ view: Mounted; add(name: string): void; addAll(names: string[]): void; network: { down: boolean }; keys: string[] }> {
  let exposed: Uploader | undefined
  const mounted = mount(FileUpload as Component, () => ({ upload: uploads.uploadFile, name: 'files', ref: (value: unknown) => { exposed = value as Uploader }, ...props }))
  const network = { down: false }
  const keys: string[] = []
  const engine = mounted.engine
  mounted.pair.value = createLivePair({
    identity: () => 'test:ada',
    client: { baseURL: '/api/v1', fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST') keys.push((init.headers as Record<string, string>)['Idempotency-Key'] ?? '')
      if (network.down) throw new TypeError('Failed to fetch')
      const response = await engine.fetch(input, init)
      await settle(3)
      return response
    }) as typeof fetch },
    connection: { url: 'ws://fake/api/v1/socket', WebSocket: engine.WebSocket },
  })
  await settle()
  const addAll = (names: string[]): void => exposed?.add(names.map((name) => new File([`%PDF-1.4 ${name}`], name, { type: name.endsWith('.gif') ? 'image/gif' : 'application/pdf' })))
  return { view: mounted, add: (name) => addAll([name]), addAll, network, keys }
}

const rowsNamed = (name: string): HTMLElement[] => [...view!.root.querySelectorAll<HTMLElement>('.ui-file-upload__row')].filter((row) => nameOf(row) === name)
const nameOf = (row: Element): string => { const name = row.querySelector('.ui-file__name')!; return (name.querySelector('.ui-visually-hidden') ?? name).textContent ?? '' }
/** Without those on their way out. */
const names = (): string[] => [...view!.root.querySelectorAll('.ui-file-upload__row:not([inert])')].map(nameOf)
const button = (label: string): HTMLButtonElement | null => view!.root.querySelector(`button[aria-label="${label}"]`)
const retryOf = (name: string): HTMLButtonElement | null => button(`Retry ${name}`)
const removeOf = (name: string): HTMLButtonElement | null => button(`Remove ${name}`)
const full = (): string => view!.root.querySelector('.ui-file-upload__full')?.textContent?.trim() ?? ''
const running = (): boolean => view!.root.querySelector('.ui-file[data-state="sending"], .ui-file[data-state="waiting"]') !== null
/** Waits until no upload runs: answered over the slow network of mountUpload, or failed. */
async function answered(): Promise<void> {
  await settle(1)
  for (let round = 0; round < 40 && running(); round++) await settle(1)
  // Vue drops a click stamped in the millisecond its button's listener was attached (Button's
  // capture listener stamps it first), so a button rendered just now needs the clock to move.
  await new Promise((resolve) => setTimeout(resolve, 2))
}
/** Takes the place of the client: each file waits until the test settles it. */
function byHand(): { sent: { name: string; signal: AbortSignal; progress: (sent: number, total: number | null) => void; answer: (id: string) => void; refuse: (error: Error) => void }[]; upload: (file: File, options: { signal: AbortSignal; onProgress: (sent: number, total: number | null) => void }) => Promise<unknown> } {
  const sent: ReturnType<typeof byHand>['sent'] = []
  return { sent, upload: (file, { signal, onProgress }) => new Promise((resolve, reject) => {
    sent.push({ name: file.name, signal, progress: onProgress, answer: (id) => resolve({ id }), refuse: reject })
    open.push(() => resolve({ id: `left-${file.name}` }))
    signal.addEventListener('abort', () => reject(signal.reason))
  }) }
}

test('an upload shows once: its own row, then the live row of its answer', async () => {
  const mounted = await mountUpload({ files: live.files })
  view = mounted.view
  mounted.add('report.pdf')
  const counts: number[] = []
  for (let round = 0; round < 12; round++) {
    await settle(1)
    counts.push(rowsNamed('report.pdf').length)
  }
  expect(Math.max(...counts)).toBe(1)
  expect(counts.at(-1)).toBe(1)
  expect(running()).toBe(false)
})

test('no answer offers Retry: it sends the same key, the row keeps its place and focus, the file shows once', async () => {
  const uploaded: unknown[] = []
  const mounted = await mountUpload({ files: live.files, onUploaded: (response: unknown) => uploaded.push(response) })
  view = mounted.view
  mounted.network.down = true
  for (const name of ['older-1.pdf', 'older-2.pdf', 'report.pdf']) {
    mounted.add(name)
    await answered()
  }
  expect(rowsNamed('report.pdf')[0]?.querySelector('[data-kind="error"]')).not.toBeNull()
  const retry = retryOf('report.pdf')
  expect(retry?.dataset['action']).toBe('uploadFile')
  mounted.network.down = false
  retry?.focus()
  retry?.click()
  const row = rowsNamed('report.pdf')[0]
  expect(document.activeElement).toBe(row!)
  const counts: number[] = []
  for (let round = 0; round < 12; round++) {
    await settle(1)
    counts.push(rowsNamed('report.pdf').length)
  }
  expect(Math.max(...counts)).toBe(1)
  expect(rowsNamed('report.pdf')[0]?.querySelector('[data-kind="error"]')).toBeNull()
  expect(retryOf('report.pdf')).toBeNull()
  expect(uploaded).toHaveLength(1)
  // The server's row took the upload's place: the same element, still on top above the failed ones.
  expect(view.root.querySelector('.ui-file-upload__row')).toBe(row!)
  expect(names().slice(0, 3)).toEqual(['report.pdf', 'older-2.pdf', 'older-1.pdf'])
  expect(document.activeElement).toBe(row!)
  // Both tries carry one key; a new pick of the same file is another upload with its own.
  mounted.network.down = true
  mounted.add('report.pdf')
  await settle(1)
  const [, , first, again, pick] = mounted.keys
  expect(mounted.keys).toHaveLength(5)
  expect(again).toBe(first!)
  expect(pick).not.toBe(first!)
})

test('a script that clicks Retry twice and Remove in one task sends once and keeps the row', async () => {
  const uploaded: unknown[] = []
  const mounted = await mountUpload({ onUploaded: (response: unknown) => uploaded.push(response) })
  view = mounted.view
  mounted.network.down = true
  mounted.add('a.pdf')
  await answered()
  mounted.network.down = false
  const [retry, remove] = [retryOf('a.pdf'), removeOf('a.pdf')]
  retry?.click()
  retry?.click()
  remove?.click()
  await answered()
  expect(mounted.keys).toHaveLength(2)
  expect(names()).toEqual(['a.pdf'])
  expect(uploaded).toHaveLength(1)
})

test('what cannot be taken is said in a row before anything is sent, and goes one by one', async () => {
  const mounted = await mountUpload({ maxSize: 40 })
  view = mounted.view
  mounted.add('keep.pdf')
  await answered()
  mounted.add('animation.gif')
  await answered()
  expect(mounted.keys).toHaveLength(1)
  expect(rowsNamed('animation.gif')[0]?.textContent).toContain('This file type is not supported. Choose PDF, PNG, JPG, TXT, or CSV.')
  expect(retryOf('animation.gif')).toBeNull()
  const remove = removeOf('animation.gif')
  remove?.click()
  remove?.click()
  await settle()
  expect(names()).toEqual(['keep.pdf'])
  mounted.add('a name that makes the file larger than forty bytes.pdf')
  await answered()
  expect(view.root.textContent).toContain('Larger than 40 B. Choose a smaller file.')
})

test('a refusal of the server shows its reason and no Retry', async () => {
  const mounted = await mountUpload({ accept: [] })
  view = mounted.view
  mounted.add('animation.gif')
  await answered()
  expect(mounted.keys).toHaveLength(1)
  expect(rowsNamed('animation.gif')[0]?.querySelector('[data-kind="error"]')).not.toBeNull()
  expect(retryOf('animation.gif')).toBeNull()
})

test('Cancel stops the upload, the row goes and the next one in line starts; three run at a time, in the order they came', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload })
  view = mounted.view
  mounted.addAll(['1.pdf', '2.pdf', '3.pdf', '4.pdf', '5.pdf'])
  await settle(1)
  expect(names()).toEqual(['1.pdf', '2.pdf', '3.pdf', '4.pdf', '5.pdf'])
  expect(hand.sent.map(({ name }) => name)).toEqual(['1.pdf', '2.pdf', '3.pdf'])
  expect(rowsNamed('4.pdf')[0]?.textContent).toContain('Waiting to upload')
  button('Cancel 2.pdf')?.click()
  await settle(2)
  expect(hand.sent[1]!.signal.aborted).toBe(true)
  expect(names()).toEqual(['1.pdf', '3.pdf', '4.pdf', '5.pdf'])
  expect(hand.sent.map(({ name }) => name)).toEqual(['1.pdf', '2.pdf', '3.pdf', '4.pdf'])
  expect(view.root.textContent).toContain('0 of 4 uploaded')
})

test('with maxFiles 1 a failed replacement leaves the old file, and its retry replaces it', async () => {
  const mounted = await mountUpload({ maxFiles: 1 })
  view = mounted.view
  mounted.add('old.pdf')
  await answered()
  mounted.network.down = true
  mounted.add('new.pdf')
  await answered()
  expect(names()).toEqual(['new.pdf', 'old.pdf'])
  mounted.network.down = false
  retryOf('new.pdf')?.click()
  await settle(1)
  expect(names()).toEqual(['new.pdf', 'old.pdf'])
  await answered()
  await settle()
  expect(names()).toEqual(['new.pdf'])
})

const asked = (): HTMLDialogElement | null => document.querySelector('dialog[open]')
const answer = (label: string): void => [...asked()!.querySelectorAll('button')].find((each) => each.textContent?.trim() === label)?.click()

test('a file that was there before goes only after a question that names it; a refusal is said there', async () => {
  const removed: string[] = []
  const mounted = await mountUpload({ files: [{ id: 'f1', name: 'old.pdf', size: 10 }], remove: async (id: string) => {
    removed.push(id)
    if (removed.length === 1) throw new TypeError('Failed to fetch')
  } })
  view = mounted.view
  removeOf('old.pdf')?.click()
  await settle()
  expect([removed, asked()?.textContent?.includes('Remove old.pdf?')]).toEqual([[], true])
  await new Promise((resolve) => setTimeout(resolve, 2))
  answer('Cancel')
  await settle()
  expect([removed, names()]).toEqual([[], ['old.pdf']])
  removeOf('old.pdf')?.click()
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 2))
  answer('Remove file')
  await settle()
  expect([removed, names(), asked()?.querySelector('[role="alert"], .ui-banner') !== null]).toEqual([['f1'], ['old.pdf'], true])
  answer('Remove file')
  await settle()
  expect([removed, names()]).toEqual([['f1', 'f1'], []])
})

test('with a way back nothing is asked, and the row comes back with it', async () => {
  const calls: string[] = []
  let history: Undo | undefined
  const Application = defineComponent({ inheritAttrs: false, setup(_, { attrs }) { history = provideUndo(); return () => h(FileUpload as Component, attrs) } })
  view = mount(Application, () => ({ name: 'files', upload: byHand().upload, files: [{ id: 'f1', name: 'old.pdf', size: 10 }], remove: async (id: string) => { calls.push(`remove ${id}`) }, restore: async (id: string) => { calls.push(`restore ${id}`) } }))
  await settle()
  removeOf('old.pdf')?.click()
  await settle()
  expect([calls, names(), asked()]).toEqual([['remove f1'], [], null])
  await history!.undo()
  await settle()
  expect([calls, names()]).toEqual([['remove f1', 'restore f1'], ['old.pdf']])
})

test('what came in this visit goes without a question: the person still has it', async () => {
  const removed: string[] = []
  const hand = byHand()
  view = (await mountUpload({ upload: hand.upload, remove: async (id: string) => { removed.push(id) } })).view
  drag('drop', view.root.querySelector('.ui-file-dropzone__zone')!, [pdf])
  await settle(2)
  hand.sent[0]!.answer('n1')
  await answered()
  removeOf('dropped.pdf')?.click()
  await settle()
  expect([removed, names(), asked()]).toEqual([['n1'], [], null])
})

test('the line about all of them stays when they are there, counts what failed and tries it again in one press', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload })
  view = mounted.view
  const line = (): HTMLElement | null => view!.root.querySelector('.ui-file-upload__all')
  mounted.addAll(['1.pdf', '2.pdf', '3.pdf'])
  await settle(1)
  expect(line()?.textContent).toContain('0 of 3 uploaded')
  hand.sent[0]!.answer('a')
  for (const each of hand.sent.slice(1)) each.refuse(new TypeError('Failed to fetch'))
  await answered()
  expect(line()?.textContent).toContain('1 of 3 uploaded, 2 failed')
  const again = [...line()!.querySelectorAll('button')].find((each) => each.textContent?.includes('Retry 2 files'))!
  again.focus()
  again.click()
  await settle(1)
  expect(hand.sent.map(({ name }) => name)).toEqual(['1.pdf', '2.pdf', '3.pdf', '2.pdf', '3.pdf'])
  expect(document.activeElement).toBe(line())
  for (const each of hand.sent.slice(3)) each.answer(each.name)
  await answered()
  expect(line()?.textContent?.trim()).toBe('3 files uploaded')
})

test('two hundred files are twelve rows and a press for the others', async () => {
  const mounted = await mountUpload({ upload: byHand().upload })
  view = mounted.view
  mounted.addAll(Array.from({ length: 200 }, (_, index) => `${index}.pdf`))
  await settle(1)
  expect(names()).toHaveLength(12)
  ;[...view.root.querySelectorAll('button')].find((each) => each.textContent?.includes('Show 188 more'))?.click()
  await settle(1)
  expect(names()).toHaveLength(200)
})

test('what a live read does not answer any more is said', async () => {
  const mounted = await mountUpload({ files: live.files })
  view = mounted.view
  const { engine } = view
  const [like] = engine.store.tables.files
  engine.step(() => { for (let n = 0; n < 120; n++) engine.context.insert('files', { ...like!, id: `more-${n}`, name: `more-${n}.pdf` }) })
  await settle()
  const beyond = (): string | undefined => view!.root.querySelector('.ui-file-upload__beyond')?.textContent ?? undefined
  expect(beyond()).toBeUndefined()
  ;[...view.root.querySelectorAll('button')].find((each) => each.textContent?.startsWith('Show '))!.click()
  await settle(1)
  expect(beyond()).toBe(`${engine.store.tables.files.length - 100} more files are not shown here.`)
})

test('more than there is room for: those that fit go, the others are counted; a retry without room stays failed', async () => {
  const mounted = await mountUpload({ maxFiles: 2 })
  view = mounted.view
  mounted.network.down = true
  mounted.add('b.pdf')
  await answered()
  mounted.network.down = false
  mounted.addAll(['c.pdf', 'd.pdf', 'e.pdf', 'f.pdf'])
  await answered()
  expect(names()).toEqual(['c.pdf', 'd.pdf', 'b.pdf'])
  expect(full()).toBe('e.pdf and f.pdf were not added: the limit is 2.')
  retryOf('b.pdf')?.click()
  await answered()
  expect(full()).toBe('At most 2 files.')
  expect(retryOf('b.pdf')).not.toBeNull()
})

test('the row shows the share while it is reported, none while it cannot be; a break says where; all sent is not done', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload })
  view = mounted.view
  mounted.add('report.pdf')
  await settle(1)
  const words = (): string => rowsNamed('report.pdf')[0]?.querySelector('.ui-file__detail')?.textContent ?? ''
  const bar = (): HTMLProgressElement => view!.root.querySelector('progress')!
  expect(words()).toBe('Uploading')
  expect(bar().hasAttribute('value')).toBe(false)
  hand.sent[0]!.progress(40, 100)
  await settle(1)
  expect(words()).toBe('7.6 B of 19 B')
  expect(bar().value).toBe(40)
  hand.sent[0]!.progress(100, 100)
  await settle(1)
  expect(words()).toBe('Sent, saving')
  expect(bar().hasAttribute('value')).toBe(false)
  hand.sent[0]!.progress(61.8, 100)
  hand.sent[0]!.refuse(new TypeError('Failed to fetch'))
  await settle(1)
  expect(words()).toContain('The connection was lost at 61%.')
})

test('a file whose connection was gone goes on by itself when that is back', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload })
  view = mounted.view
  const online = Object.getOwnPropertyDescriptor(navigator, 'onLine')
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  try {
    mounted.add('report.pdf')
    await settle(1)
    hand.sent[0]!.refuse(new TypeError('Failed to fetch'))
    await settle(1)
    expect(retryOf('report.pdf')).not.toBeNull()
  } finally {
    if (online) Object.defineProperty(navigator, 'onLine', online)
    else delete (navigator as { onLine?: boolean }).onLine
  }
  window.dispatchEvent(new Event('online'))
  await settle(1)
  expect(hand.sent).toHaveLength(2)
})

/** A drag as the browser sends it; jsdom has no DataTransfer. */
function drag(type: string, target: Element, files: File[], extra: object = {}): Event {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const items = files.map((file) => ({ kind: 'file', type: file.type, getAsFile: () => file }))
  Object.assign(event, { dataTransfer: { types: ['Files'], files, items, dropEffect: 'none' }, ...extra })
  target.dispatchEvent(event)
  return event
}
const pdf = new File(['%PDF'], 'dropped.pdf', { type: 'application/pdf' })

test('files over the window light the place; let go beside it they are caught and not taken', async () => {
  const hand = byHand()
  view = (await mountUpload({ upload: hand.upload })).view
  const zone = view.root.querySelector<HTMLElement>('.ui-file-dropzone__zone')!
  drag('dragenter', document.body, [pdf])
  await settle(1)
  expect(zone.dataset['state']).toBe('near')
  drag('dragenter', zone, [pdf])
  await settle(1)
  expect(zone.dataset['state']).toBe('over')
  expect(drag('drop', document.body, [pdf]).defaultPrevented).toBe(true)
  await settle(1)
  expect(zone.dataset['state']).toBeUndefined()
  expect(hand.sent).toHaveLength(0)
  drag('drop', zone, [pdf])
  await settle(2)
  expect(hand.sent.map(({ name }) => name)).toEqual(['dropped.pdf'])
})

test('anywhere: let go on any part of the page they are taken; a dragged text is none of its business', async () => {
  const hand = byHand()
  view = (await mountUpload({ upload: hand.upload, anywhere: 'Drop to add to job 2214' })).view
  drag('dragenter', document.body, [pdf])
  await settle(2)
  expect(document.querySelector('.ui-drop-overlay')?.textContent).toContain('Drop to add to job 2214')
  drag('drop', document.body, [pdf])
  await settle(2)
  expect(hand.sent).toHaveLength(1)
  const text = new Event('dragover', { bubbles: true, cancelable: true })
  Object.assign(text, { dataTransfer: { types: ['text/plain'], files: [], items: [] } })
  document.body.dispatchEvent(text)
  expect(text.defaultPrevented).toBe(false)
})

test('a pasted screenshot gets a name of its own; cells pasted into a field stay text', async () => {
  const hand = byHand()
  view = (await mountUpload({ upload: hand.upload })).view
  const paste = (target: Element, types: string[]): Event => {
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { files: [new File(['x'], 'image.png', { type: 'image/png' })], types } })
    target.dispatchEvent(event)
    return event
  }
  expect(paste(document.body, ['Files']).defaultPrevented).toBe(true)
  await settle(1)
  expect(hand.sent[0]!.name).toMatch(/^Screenshot \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.png$/)
  const field = view.root.appendChild(document.createElement('input'))
  expect(paste(field, ['text/plain', 'text/html', 'Files']).defaultPrevented).toBe(false)
})

test('a required Field does not ask for the file that was just chosen', async () => {
  view = mount(defineComponent({ render: () => h(Field, { label: 'Drawing', required: true }, () => h(FileUpload as Component, { name: 'drawing', maxFiles: 1, upload: byHand().upload })) }) as Component, () => ({}))
  await settle()
  const input = view.root.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { configurable: true, value: [new File(['%PDF'], 'rev-E.pdf', { type: 'application/pdf' })] })
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await new Promise((resolve) => setTimeout(resolve, 20))
  await settle()
  expect(names()).toEqual(['rev-E.pdf'])
  expect(view.root.querySelector('.ui-field__error')).toBeNull()
})

const line = (): string => view!.root.querySelector('.ui-file-upload__all')?.textContent?.trim() ?? ''

test('a file that was refused is missing: no tick, and it is said aloud', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload, accept: ['application/pdf'] })
  view = mounted.view
  mounted.addAll(['a.pdf', 'b.pdf', 'c.gif'])
  await settle(1)
  hand.sent[0]!.answer('a')
  hand.sent[1]!.answer('b')
  await answered()
  expect(line()).toBe('2 of 3 uploaded, 1 not added')
  expect(view.root.querySelector('.ui-file-upload__all')?.getAttribute('data-state')).toBe('failed')
  expect(view.root.querySelector('[role="status"].ui-visually-hidden')?.textContent).toBe('2 of 3 uploaded, 1 not added')
  removeOf('c.gif')!.click()
  await settle(1)
  expect(line()).toBe('2 files uploaded')
})

test('with room for one: the same file again, which the server answers with the id it has, is not deleted', async () => {
  const removed: string[] = []
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload, maxFiles: 1, files: [{ id: 'f1', name: 'lease.pdf', size: 9 }], remove: async (id: string) => { removed.push(id) } })
  view = mounted.view
  mounted.add('lease.pdf')
  await settle(1)
  hand.sent[0]!.answer('f1')
  await answered()
  expect(removed).toEqual([])
  expect(names()).toEqual(['lease.pdf'])
  mounted.add('lease-2.pdf')
  await settle(1)
  hand.sent[1]!.answer('f2')
  await answered()
  expect(removed).toEqual(['f1'])
})

test('a file that waits for its turn goes to the record it was picked for', async () => {
  const to: string[] = []
  const params = shallowRef({ jobId: 'A' })
  let exposed: Uploader | undefined
  const target = { ...uploads.uploadFile, pathParameters: ['jobId'], path: '/jobs/{jobId}/files' }
  view = mount(defineComponent({ setup: () => () => h(FileUpload as Component, { ref: (value: unknown) => { exposed = value as Uploader }, name: 'files', upload: target, params: params.value }) }) as Component, () => ({}))
  view.pair.value = createLivePair({
    identity: () => 'test:ada',
    client: { baseURL: '/api/v1', fetch: ((input: RequestInfo | URL) => { to.push(String(input)); return new Promise((resolve) => open.push(() => resolve(new Response('{"id":"x"}', { status: 201, headers: { 'Content-Type': 'application/json' } })))) }) as typeof fetch },
    connection: { url: 'ws://fake/api/v1/socket', WebSocket: view.engine.WebSocket },
  })
  await settle()
  exposed!.add(['1.pdf', '2.pdf', '3.pdf', '4.pdf'].map((name) => new File(['%PDF'], name, { type: 'application/pdf' })))
  await settle(1)
  params.value = { jobId: 'B' }
  await settle(1)
  open.shift()!()
  await settle(3)
  expect(to).toHaveLength(4)
  expect(to.every((url) => url.includes('/jobs/A/files'))).toBe(true)
})

test('a file of this visit that a colleague takes away is gone here, too', async () => {
  const hand = byHand()
  const state = reactive<{ files: { id: string; name: string; size: number }[] }>({ files: [] })
  let exposed: Uploader | undefined
  view = mount(defineComponent({ setup: () => () => h(FileUpload as Component, { ref: (value: unknown) => { exposed = value as Uploader }, name: 'files', upload: hand.upload, files: state.files }) }) as Component, () => ({}))
  await settle()
  exposed!.add([new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })])
  await settle(1)
  hand.sent[0]!.answer('f1')
  await answered()
  expect(names()).toEqual(['a.pdf'])
  state.files = [{ id: 'f1', name: 'a.pdf', size: 4 }]
  await settle(1)
  expect(names()).toEqual(['a.pdf'])
  state.files = []
  await settle(1)
  expect(names()).toEqual([])
})

test('on another page the files go on: the tab asks before it closes, and one that breaks is said where one is now', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload })
  mounted.addAll(['a.pdf', 'b.pdf'])
  await settle(1)
  mounted.view.unmount()
  const asks = (): boolean => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  expect(asks()).toBe(true)
  hand.sent[0]!.answer('a')
  hand.sent[1]!.refuse(new TypeError('Failed to fetch'))
  await settle(2)
  expect(asks()).toBe(false)
  const said = toasts.find(({ key }) => key?.startsWith('ui:uploads:'))
  expect(said?.message).toBe('b.pdf was not uploaded')
  said!.action!.run()
  await settle(1)
  expect(hand.sent).toHaveLength(3)
  expect(asks()).toBe(true)
  hand.sent[2]!.answer('b')
  await settle(1)
  expect(asks()).toBe(false)
})

test('what is pasted goes into the place that has the focus, and into none where that is not plain', async () => {
  const [one, two] = [byHand(), byHand()]
  view = mount(defineComponent({ render: () => h('div', [h(FileUpload as Component, { name: 'one', upload: one.upload }), h(FileUpload as Component, { name: 'two', upload: two.upload })]) }) as Component, () => ({}))
  await settle()
  const paste = (): boolean => {
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { files: [new File(['x'], 'scan.png', { type: 'image/png' })], types: ['Files'] } })
    document.activeElement!.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(paste()).toBe(false)
  view.root.querySelector<HTMLInputElement>('input[name=one]')!.focus()
  expect(paste()).toBe(true)
  await settle(1)
  expect([one.sent.length, two.sent.length]).toEqual([1, 0])
})

test('a place that takes nothing of what is dragged does not ask for it', async () => {
  const hand = byHand()
  view = (await mountUpload({ upload: hand.upload, accept: ['image/*'] })).view
  const zone = view.root.querySelector<HTMLElement>('.ui-file-dropzone__zone')!
  drag('dragenter', document.body, [pdf])
  await settle(1)
  expect(zone.dataset['state']).toBeUndefined()
  drag('drop', document.body, [pdf])
})

test('a file that was there and is picked once more keeps its question: the server has it under the same id', async () => {
  const removed: string[] = []
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload, files: [{ id: 'f1', name: 'lease.pdf', size: 9 }], remove: async (id: string) => { removed.push(id) } })
  view = mounted.view
  mounted.addAll(['lease.pdf', 'plan.pdf'])
  await settle(1)
  hand.sent[0]!.answer('f1')
  hand.sent[1]!.answer('f2')
  await answered()
  expect(names()).toEqual(['lease.pdf', 'plan.pdf'])
  removeOf('lease.pdf')!.click()
  await settle()
  expect([removed, asked()?.textContent?.includes('Remove lease.pdf?')]).toEqual([[], true])
  await new Promise((resolve) => setTimeout(resolve, 2))
  answer('Cancel')
  await settle()
  removeOf('plan.pdf')!.click()
  await settle()
  expect([removed, asked()]).toEqual([['f2'], null])
})

test('a file whose row came before the answer is gone, too, when a colleague takes it away', async () => {
  const hand = byHand()
  const state = reactive<{ files: { id: string; name: string; size: number }[] }>({ files: [] })
  let exposed: Uploader | undefined
  view = mount(defineComponent({ setup: () => () => h(FileUpload as Component, { ref: (value: unknown) => { exposed = value as Uploader }, name: 'files', upload: hand.upload, files: state.files }) }) as Component, () => ({}))
  await settle()
  exposed!.add([new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })])
  await settle(1)
  state.files = [{ id: 'f1', name: 'a.pdf', size: 4 }]
  await settle(1)
  hand.sent[0]!.answer('f1')
  await answered()
  expect(names()).toEqual(['a.pdf'])
  state.files = []
  await settle(1)
  expect(names()).toEqual([])
})

/** A folder as the browser hands it over; a name with "locked" cannot be opened. */
const folder = (name: string, files: string[]): object => ({
  isDirectory: true, name,
  createReader: () => {
    const batches = [files.map((file) => ({ isDirectory: false, name: file, file: (yes: (file: File) => void, no: () => void) => (file.includes('locked') ? no() : yes(new File(['%PDF'], file, { type: 'application/pdf' }))) })), []]
    return { readEntries: (yes: (entries: object[]) => void, no: () => void) => (name.includes('locked') ? no() : yes(batches.shift() ?? [])) }
  },
})

test('what a dropped folder does not give away stands in the list as missing', async () => {
  const hand = byHand()
  view = (await mountUpload({ upload: hand.upload })).view
  const event = new Event('drop', { bubbles: true, cancelable: true })
  const items = [folder('site', ['one.pdf', 'two locked.pdf', '.hidden']), folder('locked away', [])].map((entry) => ({ kind: 'file', type: '', getAsFile: () => null, webkitGetAsEntry: () => entry }))
  Object.assign(event, { dataTransfer: { types: ['Files'], files: [], items, dropEffect: 'none' } })
  view.root.querySelector('.ui-file-dropzone__zone')!.dispatchEvent(event)
  await settle(2)
  expect(names()).toEqual(['one.pdf', 'two locked.pdf', 'locked away'])
  hand.sent[0]!.answer('one')
  await answered()
  expect(line()).toBe('1 of 3 uploaded, 2 not added')
  expect(rowsNamed('two locked.pdf')[0]!.textContent).toContain('Your browser could not open this file.')
})

test('with the focus in a place its files go there, not to an overlay for the page', async () => {
  const [job, leases] = [byHand(), byHand()]
  view = mount(defineComponent({ render: () => h('div', [
    h('section', [h(FileUpload as Component, { name: 'job', upload: job.upload, anywhere: true })]),
    h('section', [h(FileUpload as Component, { name: 'leases', upload: leases.upload, anywhere: true })]),
  ]) }) as Component, () => ({}))
  await settle()
  view.root.querySelector<HTMLInputElement>('input[name=job]')!.focus()
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.assign(event, { clipboardData: { files: [new File(['x'], 'scan.png', { type: 'image/png' })], types: ['Files'] } })
  document.activeElement!.dispatchEvent(event)
  await settle(1)
  expect([job.sent.length, leases.sent.length]).toEqual([1, 0])
})

test('a file that was refused goes on saying so after the next pick, until it comes in another form', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload, accept: ['application/pdf'] })
  view = mounted.view
  mounted.add('shutters.gif')
  mounted.add('offer.pdf')
  await settle(1)
  expect(names()).toEqual(['offer.pdf', 'shutters.gif'])
  mounted.add('Shutters.pdf')
  await settle(1)
  expect(names()).toEqual(['Shutters.pdf', 'offer.pdf'])
})

test('with room for one: what was picked last without a connection goes up, not what was picked first', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload, maxFiles: 1 })
  view = mounted.view
  const online = Object.getOwnPropertyDescriptor(navigator, 'onLine')
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  try {
    for (const name of ['rev-A.pdf', 'rev-B.pdf']) {
      mounted.add(name)
      await settle(1)
      hand.sent.at(-1)!.refuse(new TypeError('Failed to fetch'))
      await settle(1)
    }
    expect(names()).toEqual(['rev-B.pdf'])
  } finally {
    if (online) Object.defineProperty(navigator, 'onLine', online)
    else delete (navigator as { onLine?: boolean }).onLine
  }
  window.dispatchEvent(new Event('online'))
  await settle(1)
  expect(hand.sent.map(({ name }) => name)).toEqual(['rev-A.pdf', 'rev-B.pdf', 'rev-B.pdf'])
})

/** FileUpload with rows that a test changes under it. */
async function overRows(props: Record<string, unknown>, first: { id: string; name: string; size: number }[]) {
  const state = reactive({ files: first })
  let exposed: Uploader | undefined
  view = mount(FileUpload as Component, () => ({ ref: (value: unknown) => { exposed = value as Uploader }, name: 'files', files: state.files, ...props }))
  await settle()
  return { state, add: (...picked: string[]) => exposed!.add(picked.map((name) => new File(['%PDF'], name, { type: 'application/pdf' }))) }
}

test('with room for one: what a colleague has put there meanwhile is not replaced by a retry, nor by one on its way', async () => {
  const removed: string[] = []
  const hand = byHand()
  const { state, add } = await overRows({ upload: hand.upload, maxFiles: 1, remove: async (id: string) => { removed.push(id) } }, [{ id: 'a', name: 'a.pdf', size: 1 }])
  add('b.pdf')
  await settle(1)
  hand.sent[0]!.refuse(new TypeError('Failed to fetch'))
  await answered()
  state.files = [{ id: 'c', name: 'c.pdf', size: 1 }]
  await settle(1)
  retryOf('b.pdf')!.click()
  await settle(1)
  expect([hand.sent.length, full()]).toEqual([1, 'There is another file here now. Remove it first to upload this one.'])
  removeOf('b.pdf')!.click()
  await settle(1)
  add('d.pdf')
  await settle(1)
  state.files = [{ id: 'e', name: 'e.pdf', size: 1 }]
  await settle(1)
  hand.sent[1]!.answer('d')
  await answered()
  expect(removed).toEqual([])
  expect(names()).toEqual(['d.pdf', 'e.pdf'])
})

test('picked before the list was there, nobody knows whether it is new: it does not go without a question', async () => {
  const hand = byHand()
  const removed: string[] = []
  const mounted = await mountUpload({ upload: hand.upload, files: live.files, remove: async (id: string) => { removed.push(id) } })
  view = mounted.view
  view.engine.show('error')
  await settle()
  mounted.add('lease.pdf')
  await settle(1)
  hand.sent[0]!.answer('file-7')
  await answered()
  removeOf('lease.pdf')!.click()
  await settle()
  expect([removed, asked()?.textContent?.includes('Remove lease.pdf?')]).toEqual([[], true])
  answer('Cancel')
  await settle()
})

test('there was no room for one: it is named and counted as missing until somebody has read it', async () => {
  const hand = byHand()
  const mounted = await mountUpload({ upload: hand.upload, maxFiles: 3 })
  view = mounted.view
  mounted.addAll(['a.pdf', 'b.pdf', 'c.pdf', 'd.pdf'])
  await settle(1)
  for (const { name, answer } of [...hand.sent]) answer(name)
  await answered()
  expect(full()).toBe('d.pdf was not added: the limit is 3.')
  expect(line()).toBe('3 of 4 uploaded, 1 not added')
  expect(view.root.querySelector('[role="status"].ui-visually-hidden')?.textContent).toBe('3 of 4 uploaded, 1 not added')
  // Making room for it does not bring it.
  removeOf('a.pdf')!.click()
  await settle(1)
  expect(full()).toBe('d.pdf was not added: the limit is 3.')
  button('Close')!.click()
  await settle(1)
  expect([full(), line()]).toEqual(['', '2 files uploaded'])
})

test('a form that keeps the ids hears of one that goes', async () => {
  const hand = byHand()
  const ids: string[] = []
  const mounted = await mountUpload({ upload: hand.upload, maxFiles: 1, onUploaded: ({ id }: { id: string }) => ids.push(id), onRemoved: (id: string) => ids.splice(ids.indexOf(id), 1) })
  view = mounted.view
  mounted.add('a.pdf')
  await settle(1)
  hand.sent[0]!.answer('a')
  await answered()
  mounted.add('b.pdf')
  await settle(1)
  hand.sent[1]!.answer('b')
  await answered()
  expect(ids).toEqual(['b'])
  removeOf('b.pdf')!.click()
  await settle(1)
  expect(ids).toEqual([])
})

test('two pages that were left each say what failed there, and try their own again', async () => {
  const [one, two] = [byHand(), byHand()]
  for (const [hand, name] of [[one, 'a.pdf'], [two, 'b.pdf']] as const) {
    const mounted = await mountUpload({ upload: hand.upload })
    mounted.add(name)
    await settle(1)
    mounted.view.unmount()
  }
  one.sent[0]!.refuse(new TypeError('Failed to fetch'))
  two.sent[0]!.refuse(new TypeError('Failed to fetch'))
  await settle(2)
  expect(toasts.map(({ message }) => message)).toEqual(['a.pdf was not uploaded', 'b.pdf was not uploaded'])
  toasts[0]!.action!.run()
  await settle(1)
  expect([one.sent.length, two.sent.length]).toEqual([2, 1])
})

test('let go on a place that takes nothing now, turned off or full, a file goes nowhere else', async () => {
  const [page, off, few] = [byHand(), byHand(), byHand()]
  view = mount(defineComponent({ render: () => h('div', [
    h(FileUpload as Component, { name: 'page', upload: page.upload, anywhere: true }),
    h(FileUpload as Component, { name: 'off', upload: off.upload, disabled: true }),
    h(FileUpload as Component, { name: 'few', upload: few.upload, maxFiles: 2, files: [{ id: '1', name: '1.pdf', size: 1 }, { id: '2', name: '2.pdf', size: 1 }] }),
    h('p', 'The page'),
  ]) }) as Component, () => ({}))
  await settle()
  const places = view.root.querySelectorAll<HTMLElement>('.ui-file-upload')
  for (const at of [places[1]!.querySelector<HTMLElement>('.ui-file-dropzone__zone')!, places[2]!.querySelector<HTMLElement>('li')!]) {
    drag('dragenter', at, [pdf])
    drag('drop', at, [pdf])
    await settle(2)
  }
  expect([page.sent.length, off.sent.length, few.sent.length]).toEqual([0, 0, 0])
  drag('drop', view.root.querySelector('p')!, [pdf])
  await settle(2)
  expect(page.sent).toHaveLength(1)
})

test('files that did not load are not none: it says so, and asks again', async () => {
  const mounted = await mountUpload({ files: live.files })
  view = mounted.view
  await settle()
  expect(names().length).toBeGreaterThan(0)
  view.engine.show('error')
  view.unmount()
  const again = await mountUpload({ files: live.files })
  view = again.view
  view.engine.show('error')
  await settle()
  const alert = (): Element | null => view!.root.querySelector('.ui-file-upload [role="alert"]')
  expect(alert()?.textContent).toContain('The files did not load.')
  expect(view.root.querySelector('.ui-file-dropzone')?.getAttribute('data-shape')).toBe('line')
  view.engine.show('normal')
  ;[...alert()!.querySelectorAll('button')].at(-1)!.click()
  await settle()
  expect(alert()).toBeNull()
  expect(names().length).toBeGreaterThan(0)
})
