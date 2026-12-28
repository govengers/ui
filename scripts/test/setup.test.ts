// The reset of setup.ts: what one test leaves behind, the next one does not see. In a run that
// shuffles the order the second test may come first; it then finds the clean start it checks.
import { expect, jest, test } from 'bun:test'
import { defineComponent, h, onBeforeUnmount } from 'vue'
import { toast, toasts } from '../../ui/Toast/toast'
import { isOwn, own } from '../../ui/changed'
import { mount, onUnmountAll } from './mount'

let leaked = false
let unmounted = false
const Leaky = defineComponent({
  setup() {
    onBeforeUnmount(() => (unmounted = true))
    return () => h('button', 'Leak')
  },
})

test('a test leaves a view mounted and focused, a toast, storage, a node and fake timers', () => {
  jest.useFakeTimers()
  const view = mount(Leaky)
  view.root.querySelector('button')?.focus()
  toast({ message: 'Left behind.' })
  localStorage.setItem('left', '1')
  sessionStorage.setItem('left', '1')
  document.body.append(document.createElement('aside'))
  expect(document.activeElement?.textContent).toBe('Leak')
  leaked = true
})

test('the next test starts with none of it, and a frame runs on its clock', () => {
  expect(toasts).toHaveLength(0)
  expect(localStorage.length + sessionStorage.length).toBe(0)
  expect(document.body.children).toHaveLength(0)
  expect(document.activeElement).toBe(document.body)
  expect(unmounted).toBe(leaked)
  jest.useFakeTimers()
  let ran = false
  requestAnimationFrame(() => (ran = true))
  jest.advanceTimersByTime(20)
  expect(ran).toBe(true)
  jest.useRealTimers()
})

const real = Date
test('a test leaves two clocks, each of which put back the one it found', () => {
  for (const day of ['2027-01-12', '2027-01-19']) {
    const found = Date
    globalThis.Date = class extends real { static override now = () => real.parse(day) } as DateConstructor
    onUnmountAll(() => { globalThis.Date = found })
  }
  expect(Date.now()).toBe(real.parse('2027-01-19'))
})

test('the next test reads the real clock', () => {
  expect(Date).toBe(real)
})

test('a failed comparison says which element it was, in a few lines and not with all of Vue behind its listeners', () => {
  const view = mount(defineComponent({ setup: () => () => h('button', { 'aria-label': 'Close', 'onClick': () => undefined }, 'x') }))
  const button = view.root.querySelector('button')!
  void [button.style, button.dataset]
  const said = (compare: () => void): string => { try { compare() } catch (error) { return (error as Error).message } return '' }
  const alone = said(() => expect(button).toBe(null as never))
  expect(alone).toContain('<button aria-label="Close">')
  const lists = said(() => expect(['a', button, view.root]).toEqual(['a', null, null] as never))
  expect(lists).toContain('HTMLButtonElement')
  expect([alone.length < 200, lists.length < 400]).toEqual([true, true])
})

test('a press right after the render reaches every listener on its way, also in the millisecond they were attached', () => {
  let heard = 0
  const Pressed = defineComponent({ setup: () => () => h('div', { onClick: () => heard++ }, h('button', { onClick: () => heard++ }, 'x')) })
  const now = Date.now
  Date.now = () => 1_800_000_000_000
  try { mount(Pressed).root.querySelector('button')!.click() } finally { Date.now = now }
  expect(heard).toBe(2)
})

test('a test ends while a call of the person is still under way', () => {
  void own(() => new Promise(() => undefined))
  expect(isOwn()).toBe(true)
})

test('the next test does not count it as an act', () => {
  expect(isOwn()).toBe(false)
})
