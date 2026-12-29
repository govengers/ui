// now: one clock per step for a whole page, driven here by fake timers and a clock of its own.
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { createApp, defineComponent, effectScope, h, nextTick, ref, watch, type EffectScope, type Ref } from 'vue'
import { now, setClock, useNow, type NowStep } from './now'

const start = Date.UTC(2027, 0, 19, 7, 52, 0)
let time = start
let scopes: EffectScope[] = []
beforeEach(() => {
  jest.useFakeTimers()
  time = start + 250
  setClock(() => time)
})
afterEach(() => {
  for (const scope of scopes) scope.stop()
  scopes = []
  setClock()
  hide(false)
})

/** The clock and the timers go on together, a little at a time, as they do in a browser. */
function pass(ms: number): void {
  for (let left = ms; left > 0; left -= 50) {
    time += Math.min(50, left)
    jest.advanceTimersByTime(Math.min(50, left))
  }
}
function hide(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}
function use(step?: NowStep, running?: Ref<boolean>): { at: () => string; stop: () => void } {
  const scope = effectScope()
  scopes.push(scope)
  const value = scope.run(() => useNow(step, running))!
  return { at: () => value.value.toISOString().slice(14, 23), stop: () => scope.stop() }
}

describe('the clock', () => {
  test('a minute goes over at the full minute, a second at the full second', () => {
    const [minute, second] = [use(), use('second')]
    expect([minute.at(), second.at()]).toEqual(['52:00.250', '52:00.250'])
    pass(1000)
    expect([minute.at(), second.at()]).toEqual(['52:00.250', '52:01.000'])
    pass(59_000)
    expect([minute.at(), second.at()]).toEqual(['53:00.000', '53:00.000'])
  })
  test('the last one that needs it stops in the very tick: nothing runs on', () => {
    const running = ref(true)
    const scope = effectScope()
    scopes.push(scope)
    scope.run(() => {
      const value = useNow('second', running)
      watch(value, () => (running.value = false), { flush: 'sync' })
    })
    expect(jest.getTimerCount()).toBe(1)
    pass(1000)
    expect([running.value, jest.getTimerCount()]).toEqual([false, 0])
  })
  test('everything on a page that counts seconds changes together, whenever it came', () => {
    const first = use('second')
    pass(400)
    const later = use('second')
    pass(500)
    expect([first.at(), later.at()]).toEqual(['52:01.000', '52:01.000'])
  })
  test('one timer for all of them, none after the last has gone', () => {
    const before = jest.getTimerCount()
    const all = [use('second'), use('second'), use('second')]
    expect(jest.getTimerCount() - before).toBe(1)
    for (const each of all) each.stop()
    expect(jest.getTimerCount() - before).toBe(0)
  })
})

describe('a hidden page', () => {
  test('counts nothing, and is right the moment it is seen', () => {
    const second = use('second')
    pass(1000)
    hide(true)
    const before = jest.getTimerCount()
    pass(20 * 60_000)
    expect([second.at(), jest.getTimerCount()]).toEqual(['52:01.000', before])
    hide(false)
    expect(second.at()).toBe('12:01.250')
    pass(800)
    expect(second.at()).toBe('12:02.000')
  })
  test('what is mounted meanwhile starts when it is seen', () => {
    hide(true)
    const second = use('second')
    pass(5000)
    expect(second.at()).toBe('52:00.250')
    hide(false)
    expect(second.at()).toBe('52:05.250')
  })
})

test('running stops it at the moment it ended, and starts it again', () => {
  const running = ref(true)
  const second = use('second', running)
  pass(2300)
  const before = jest.getTimerCount()
  running.value = false
  expect(jest.getTimerCount()).toBe(before - 1)
  expect(second.at()).toBe('52:02.550')
  pass(5000)
  expect(second.at()).toBe('52:02.550')
  running.value = true
  expect(second.at()).toBe('52:07.550')
})

test('setClock moves everything that shows a time; without an argument the real clock is back', () => {
  const minute = use()
  setClock(() => Date.UTC(2027, 0, 19, 15, 30))
  expect([minute.at(), now().toISOString()]).toEqual(['30:00.000', '2027-01-19T15:30:00.000Z'])
  setClock()
  expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(50)
})

test('a clock that stands still a millisecond before the full second neither runs ahead nor spins', () => {
  time = start + 999
  const second = use('second')
  let asked = 0
  setClock(() => (asked++, time))
  jest.advanceTimersByTime(60_000)
  expect(second.at()).toBe('52:00.999')
  expect(asked).toBeLessThan(200)
  time = start + 400
  jest.advanceTimersByTime(3000)
  expect(second.at()).toBe('52:00.400')
})

test('a row that shows a time and goes has its list drawn once, not twice: its rows are on their way then', async () => {
  const Row = defineComponent(() => { const at = useNow(); return () => h('li', at.value.toISOString()) })
  const rows = ref(['a', 'b'])
  let drawn = 0
  const app = createApp({ render: () => { drawn += 1; return h('ul', rows.value.map((key) => h(Row, { key }))) } })
  app.mount(document.createElement('div'))
  rows.value = ['b']
  await nextTick()
  expect(drawn).toBe(2)
  app.unmount()
})

test('knows two steps', () => {
  // @ts-expect-error an hour is no step: take the minute, the text changes when it has to
  const wrong = (): unknown => use('hour')
  expect(typeof wrong).toBe('function')
})

test('a page whose Date was replaced later is on that clock', () => {
  setClock()
  const real = globalThis.Date
  globalThis.Date = class extends real { static override now() { return start } } as DateConstructor
  try {
    expect(now().getTime()).toBe(start)
  } finally {
    globalThis.Date = real
  }
})
