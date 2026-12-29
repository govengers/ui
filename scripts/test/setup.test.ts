// The reset of setup.ts: what one test leaves behind, the next one does not see. In a run that
// shuffles the order the second test may come first; it then finds the clean start it checks.
import { expect, jest, test } from 'bun:test'
import { join } from 'node:path'
import { defineComponent, h, onBeforeUnmount, ref, watch } from 'vue'
import { toast, toasts } from '../../ui/Toast/toast'
import { isOwn, own } from '../../ui/changed'
import { mount, onUnmountAll, unmountAll, until } from './mount'
import { pristine } from './pristine'
import { TestResizeObserver } from './resize'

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
  expect(lists).toMatch(/HTMLButtonElement|<button/)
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

test('a document is put back as it was: its classes, its head, its language, its address', () => {
  const putBack = pristine(window as Window & typeof globalThis)
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 777 })
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false })
  document.head.append(document.createElement('style'))
  document.documentElement.dataset['theme'] = 'dark'
  history.replaceState(null, '', '/apps?item=3')
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: 390 })
  putBack()
  expect(document.documentElement.clientHeight).toBe(0)
  expect([document.body.clientWidth, navigator.onLine, document.head.childElementCount, document.documentElement.outerHTML.slice(0, 6), location.href]).toEqual([0, true, 0, '<html>', 'https://app.example/'])
})

test('a view that fails on its way out stops none of the others, and one that never came leaves nothing', () => {
  let ended = 0
  onUnmountAll(() => { ended += 1 })
  onUnmountAll(() => { throw new Error('gone') })
  onUnmountAll(() => { ended += 1 })
  // The one that throws has a child beside it which listens to the document already.
  let heard = 0
  const Listens = defineComponent(() => {
    const listen = (): void => { heard += 1 }
    document.addEventListener('ping', listen)
    onBeforeUnmount(() => document.removeEventListener('ping', listen))
    watch(late, listen, { flush: 'sync' })
    return () => h('i')
  })
  const late = ref(0)
  expect(() => mount(() => [h(Listens), h(() => { throw new Error('never drawn') })])).toThrow('never drawn')
  expect(unmountAll().map((failure) => (failure as Error).message)).toEqual(['gone'])
  document.dispatchEvent(new Event('ping'))
  late.value += 1
  expect([ended, document.body.childElementCount, heard]).toEqual([2, 0, 0])
})

const framed: string[] = []
let asked = false
test('a frame that is asked for in the last moment of a test', () => {
  requestAnimationFrame(() => { framed.push('drawn'); localStorage.setItem('width', '300') })
  cancelAnimationFrame(requestAnimationFrame(() => framed.push('taken back')))
  // One of them calls the next off and asks for another.
  requestAnimationFrame(() => { cancelAnimationFrame(off); requestAnimationFrame(() => framed.push('after it')) })
  const off = requestAnimationFrame(() => framed.push('called off'))
  new ResizeObserver(() => framed.push('measured')).observe(document.body.appendChild(document.createElement('p')))
  expect(framed).toEqual([])
  asked = true
})
test('has its turn before the next one', async () => {
  const whole = asked ? ['drawn', 'after it'] : []
  expect([framed, localStorage.length]).toEqual([whole, 0])
  await new Promise((resolve) => setTimeout(resolve, 40))
  // Nor does an observer of the last page hear of this one.
  expect(TestResizeObserver.last).toBeUndefined()
  TestResizeObserver.reportAll()
  expect([framed, localStorage.length]).toEqual([whole, 0])
})

test('what never comes fails the test that waits for it, and says what it was', async () => {
  let looks = 0
  await until(() => ++looks === 3)
  expect(looks).toBe(3)
  expect(await until(() => looks > 99, 40).catch((failure: Error) => failure.message)).toMatch(/never so within 40 ms: .*looks > 99/)
})

test('between two files of one process everything is put back', () => {
  const { exitCode, stderr } = Bun.spawnSync([process.execPath, 'test', 'scripts/test/pristine-1.test.ts', 'scripts/test/pristine-2.test.ts'], { cwd: join(import.meta.dir, '..', '..'), stderr: 'pipe', stdout: 'pipe' })
  expect(stderr.toString()).toContain('2 pass')
  expect(exitCode).toBe(0)
})

test('a test ends while a call of the person is still under way', () => {
  void own(() => new Promise(() => undefined))
  expect(isOwn()).toBe(true)
})

test('the next test does not count it as an act', () => {
  expect(isOwn()).toBe(false)
})
