// CopyButton mounted (D69, D123): what it shows, what it announces, and that a write which settles
// late (a newer press, another value, the unmount) says and emits nothing. That the width stays when
// it copied is layout: a browser probe checks it.
import { afterAll, afterEach, beforeAll, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, ref, type Component } from 'vue'
import { mount, type Mounted } from '../../scripts/test/mount'
import CopyButton from './CopyButton.vue'

/** The clipboard's writes, settled by the test. jsdom has none; shimmed for this file only. */
const writes: { text: string; resolve(): void; reject(error: Error): void }[] = []
const clipboard = { writeText: (text: string) => new Promise<void>((resolve, reject) => writes.push({ text, resolve, reject })) }
const provide = (value: unknown) => Object.defineProperty(navigator, 'clipboard', { configurable: true, value })
beforeAll(() => { provide(clipboard) })
afterAll(() => { Reflect.deleteProperty(navigator, 'clipboard') })

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
  jest.useRealTimers()
  writes.length = 0
  provide(clipboard)
})

async function flush(): Promise<void> {
  for (let round = 0; round < 5; round++) await nextTick()
}

/** Mounts the button and lets the clock move: Vue drops a click stamped in the millisecond its listener was attached. */
async function shown(initial: Record<string, unknown> = {}) {
  const props = reactive<Record<string, unknown>>({ value: 'INV-1', ...initial })
  const events: string[] = []
  view = mount(CopyButton as Component, () => ({ ...props, onCopied: () => events.push('copied'), onFailed: () => events.push('failed') }))
  await new Promise((resolve) => setTimeout(resolve, 2))
  const root = view.root
  const button = root.querySelector('button')!
  return {
    props,
    events,
    button,
    /** What stands there: the tick, the refusal, or the label (none on an icon alone). */
    face: () => (button.dataset['state'] === 'done' ? 'tick' : (button.querySelector('.ui-copy-button__failed') ?? button.querySelector('.ui-copy-button__words > *'))?.textContent),
    said: () => root.querySelector('[role="status"]')?.textContent,
    state: () => root.querySelector('.ui-copy-button')?.getAttribute('data-state'),
  }
}

test('a copy shows and announces Copied, emits it, and offers the copy again after 2000 ms', async () => {
  const copy = await shown({ label: 'Copy invoice number' })
  jest.useFakeTimers()
  expect([copy.face(), copy.said()]).toEqual(['Copy invoice number', ''])
  copy.button.click()
  expect(writes.map((write) => write.text)).toEqual(['INV-1'])
  writes[0]!.resolve()
  await flush()
  expect([copy.face(), copy.said(), copy.state()]).toEqual(['tick', 'Copied', 'copied'])
  expect(copy.button.getAttribute('aria-label')).toBe('Copy invoice number')
  jest.advanceTimersByTime(1999)
  await flush()
  expect(copy.state()).toBe('copied')
  jest.advanceTimersByTime(1)
  await flush()
  expect([copy.face(), copy.said(), copy.state()]).toEqual(['Copy invoice number', '', 'idle'])
  expect(copy.events).toEqual(['copied'])
})

test('a refused copy stays until the next press, and the same refusal is announced again', async () => {
  const copy = await shown()
  jest.useFakeTimers()
  copy.button.click()
  writes[0]!.reject(new Error('denied'))
  await flush()
  expect([copy.face(), copy.said()]).toEqual(['Copy failed', 'Copy failed'])
  jest.advanceTimersByTime(60_000)
  await flush()
  expect(copy.state()).toBe('failed')
  copy.button.click()
  await flush()
  expect([copy.face(), copy.said()]).toEqual(['Copy', ''])
  writes[1]!.reject(new Error('denied'))
  await flush()
  expect(copy.said()).toBe('Copy failed')
  expect(copy.events).toEqual(['failed', 'failed'])
})

test('a page without a clipboard says so', async () => {
  const copy = await shown()
  provide(undefined)
  copy.button.click()
  await flush()
  expect(copy.state()).toBe('failed')
  expect(copy.events).toEqual(['failed'])
  // It fails at once, so the second press must still render the emptied text to be heard.
  const heard: unknown[] = []
  const observer = new MutationObserver(() => heard.push(copy.said()))
  observer.observe(view!.root.querySelector('[role="status"]')!, { childList: true, characterData: true, subtree: true })
  copy.button.click()
  await flush()
  observer.disconnect()
  expect(heard).toEqual(['', 'Copy failed'])
  expect(copy.events).toEqual(['failed', 'failed'])
})

test('of two quick presses only the last write speaks, whatever settles first', async () => {
  const copy = await shown()
  copy.button.click()
  copy.button.click()
  writes[0]!.reject(new Error('denied'))
  await flush()
  expect([copy.state(), copy.events]).toEqual(['idle', []])
  writes[1]!.resolve()
  await flush()
  expect([copy.state(), copy.events]).toEqual(['copied', ['copied']])
})

test('a second copy keeps Copied on the button, empties the announcement and starts its 2000 ms anew', async () => {
  const copy = await shown()
  jest.useFakeTimers()
  copy.button.click()
  writes[0]!.resolve()
  await flush()
  jest.advanceTimersByTime(1500)
  copy.button.click()
  await flush()
  expect([copy.face(), copy.said()]).toEqual(['tick', ''])
  writes[1]!.resolve()
  await flush()
  expect(copy.said()).toBe('Copied')
  jest.advanceTimersByTime(1999)
  await flush()
  expect(copy.state()).toBe('copied')
  jest.advanceTimersByTime(1)
  await flush()
  expect(copy.state()).toBe('idle')
  // What is left is the tick on its way out, not a second reset.
  jest.advanceTimersByTime(300)
  await flush()
  expect(jest.getTimerCount()).toBe(0)
})

test('another value puts the button back to rest and makes a write still running stale', async () => {
  const copy = await shown()
  copy.button.click()
  writes[0]!.resolve()
  await flush()
  expect(copy.state()).toBe('copied')
  copy.button.click()
  copy.props['value'] = 'INV-2'
  await flush()
  expect(copy.state()).toBe('idle')
  writes[1]!.resolve()
  await flush()
  expect([copy.state(), copy.events]).toEqual(['idle', ['copied']])
  copy.button.click()
  expect(writes.at(-1)?.text).toBe('INV-2')
})

test('an empty value disables it, and `disabled` does too', async () => {
  const copy = await shown({ value: '' })
  expect(copy.button.disabled).toBe(true)
  copy.button.click()
  copy.props['value'] = 'INV-1'
  await flush()
  expect(copy.button.disabled).toBe(false)
  copy.props['disabled'] = true
  await flush()
  copy.button.click()
  expect([copy.button.disabled, writes]).toEqual([true, []])
})

test('only what was copied last has the tick; a refusal on another one stays', async () => {
  const said = reactive<string[]>([])
  view = mount(defineComponent(() => () => ['INV-1', 'INV-2', 'INV-3'].map((value) => h(CopyButton, { key: value, value, label: value, onCopied: () => said.push(value) }))))
  await new Promise((resolve) => setTimeout(resolve, 2))
  const states = () => [...view!.root.querySelectorAll('.ui-copy-button')].map((each) => each.getAttribute('data-state'))
  const press = async (at: number, worked: boolean) => {
    view!.root.querySelectorAll('button')[at]!.click()
    if (worked) writes.at(-1)!.resolve()
    else writes.at(-1)!.reject(new Error('denied'))
    await flush()
  }
  await press(0, true)
  await press(1, false)
  expect(states()).toEqual(['copied', 'failed', 'idle'])
  await press(2, true)
  expect(states()).toEqual(['idle', 'failed', 'copied'])
  await press(2, true)
  expect([states(), said]).toEqual([['idle', 'failed', 'copied'], ['INV-1', 'INV-3', 'INV-3']])
})

test('a write that ends after the copy of a later press elsewhere says nothing; after a refusal there it does', async () => {
  const said: string[] = []
  view = mount(defineComponent(() => () => ['IBAN', 'Amount'].map((value) => h(CopyButton, { key: value, value, label: value, onCopied: () => said.push(value) }))))
  await new Promise((resolve) => setTimeout(resolve, 2))
  const states = () => [...view!.root.querySelectorAll('.ui-copy-button')].map((each) => each.getAttribute('data-state'))
  const [iban, amount] = view.root.querySelectorAll('button')
  const both = async (worked: boolean) => {
    iban!.click()
    amount!.click()
    const [first, second] = writes.slice(-2)
    if (worked) second!.resolve()
    else second!.reject(new Error('denied'))
    await flush()
    first!.resolve()
    await flush()
  }
  await both(true)
  expect([states(), said]).toEqual([['idle', 'copied'], ['Amount']])
  await both(false)
  expect([states(), said]).toEqual([['copied', 'failed'], ['Amount', 'IBAN']])
})

test('a write that settles after the unmount emits nothing and starts no timer', async () => {
  const copy = await shown()
  jest.useFakeTimers()
  copy.button.click()
  view!.unmount()
  const timers = jest.getTimerCount()
  writes[0]!.resolve()
  await flush()
  expect(copy.events).toEqual([])
  expect(jest.getTimerCount()).toBe(timers)
})

test('icon only: no words, the label names it; attributes land on the button, class on the root', async () => {
  const copy = await shown({ iconOnly: true, label: 'Copy link', name: 'copy-link', class: 'mine' })
  expect(copy.face()).toBeUndefined()
  expect(copy.button.textContent?.trim()).toBe('')
  expect(copy.button.getAttribute('aria-label')).toBe('Copy link')
  expect(copy.button.getAttribute('name')).toBe('copy-link')
  expect(view!.root.querySelector('.ui-copy-button')?.classList.contains('mine')).toBe(true)
  expect(copy.button.classList.contains('mine')).toBe(false)
})

test('icon only: a refusal is said in words, which stand in its name too; the next press takes them away', async () => {
  const copy = await shown({ iconOnly: true, label: 'Copy link' })
  copy.button.click()
  writes[0]!.reject(new Error('denied'))
  await flush()
  expect([copy.face(), copy.button.textContent?.trim(), copy.button.getAttribute('aria-label')]).toEqual(['Copy failed', 'Copy failed', 'Copy link: Copy failed'])
  copy.button.click()
  await flush()
  expect([copy.face(), copy.button.textContent?.trim(), copy.button.getAttribute('aria-label')]).toEqual([undefined, '', 'Copy link'])
})

test('the tick goes also when the button that copied after it has another value by then', async () => {
  const amount = ref('386,75')
  view = mount(defineComponent(() => () => ['IBAN', amount.value].map((value, at) => h(CopyButton, { key: at, value, label: value }))))
  await new Promise((resolve) => setTimeout(resolve, 2))
  const states = () => [...view!.root.querySelectorAll('.ui-copy-button')].map((each) => each.getAttribute('data-state'))
  const [first, second] = view.root.querySelectorAll('button')
  first!.click()
  writes.at(-1)!.resolve()
  await flush()
  second!.click()
  amount.value = '400,00'
  await flush()
  expect(states()).toEqual(['copied', 'idle'])
  writes.at(-1)!.resolve()
  await flush()
  expect(states()).toEqual(['idle', 'idle'])
})
