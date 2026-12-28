// changed: the person's own change shows for a moment, everybody else's does not.
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { computed, effectScope, nextTick, ref, type EffectScope } from 'vue'
import type { Changed } from './changed'
// Its own copy: calls that other tests left open would count as acts here.
// @ts-expect-error a query makes it another module; TypeScript knows only the file
const { isOwn, own, useChanged } = await import('./changed.ts?alone') as typeof import('./changed')

let scope: EffectScope
let frames: FrameRequestCallback[] = []
const real = { raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame }
beforeEach(() => {
  jest.useFakeTimers()
  scope = effectScope()
  frames = []
  globalThis.requestAnimationFrame = (run) => frames.push(run)
  globalThis.cancelAnimationFrame = (id) => void (frames[id - 1] = () => undefined)
})
afterEach(() => {
  jest.runAllTimers()
  jest.useRealTimers()
  scope.stop()
  globalThis.requestAnimationFrame = real.raf
  globalThis.cancelAnimationFrame = real.caf
})
const frame = (): void => frames.splice(0).forEach((run) => run(0))

function order() {
  const quantity = ref(4)
  const total = computed(() => quantity.value * 25)
  const { changed, before } = scope.run(() => useChanged(total)) as Changed<number>
  return { quantity, now: () => [changed.value, before.value], add: (n = 1) => own(() => void (quantity.value += n)) }
}

test('isOwn is true while something the person did is under way', async () => {
  expect(isOwn()).toBe(false)
  own(() => { expect(isOwn()).toBe(true) })
  await nextTick()
  await nextTick()
  expect(isOwn()).toBe(false)
})

describe('an own change', () => {
  test('is true for a moment, with what it was before', async () => {
    const line = order()
    expect(line.now()).toEqual([false, undefined])
    line.add()
    await nextTick()
    expect(line.now()).toEqual([true, 100])
    jest.advanceTimersByTime(1499)
    expect(line.now()).toEqual([true, 100])
    jest.advanceTimersByTime(1)
    expect(line.now()).toEqual([false, undefined])
  })
  test('several presses add up, start the class again each time and end after the last', async () => {
    const line = order()
    line.add()
    await nextTick()
    jest.advanceTimersByTime(1000)
    line.add()
    await nextTick()
    expect(line.now()).toEqual([false, 100])
    frame()
    expect(line.now()).toEqual([true, 100])
    jest.advanceTimersByTime(1000)
    expect(line.now()).toEqual([true, 100])
    jest.advanceTimersByTime(500)
    expect(line.now()).toEqual([false, undefined])
    line.add()
    await nextTick()
    expect(line.now()).toEqual([true, 150])
  })
  test('there and back reports no difference; going on from there still counts from the start', async () => {
    const line = order()
    line.add(2)
    await nextTick()
    line.add(-2)
    await nextTick()
    frame()
    expect(line.now()).toEqual([true, undefined])
    line.add(1)
    await nextTick()
    expect(line.now()[1]).toBe(100)
  })
  test('of a call holds until it was answered, and for the push that comes behind it', async () => {
    const line = order()
    let answer!: () => void
    const saved = own(() => new Promise<void>((resolve) => (answer = resolve)))
    jest.advanceTimersByTime(3000)
    answer()
    await saved
    await nextTick()
    jest.advanceTimersByTime(400)
    line.quantity.value = 6
    await nextTick()
    expect(line.now()).toEqual([true, 100])
    jest.advanceTimersByTime(2000)
    line.quantity.value = 7
    await nextTick()
    expect(line.now()).toEqual([false, undefined])
  })
})

describe('what is not theirs', () => {
  test('what happens while a call hangs for longer than ten seconds', async () => {
    const line = order()
    void own(() => new Promise(() => undefined))
    jest.advanceTimersByTime(10_000)
    line.add()
    await nextTick()
    jest.advanceTimersByTime(2000)
    line.quantity.value = 9
    await nextTick()
    expect(line.now()).toEqual([false, undefined])
  })
  test('a push, also right after an own change that touched nothing', async () => {
    const line = order()
    line.quantity.value = 5
    await nextTick()
    expect(line.now()).toEqual([false, undefined])
    own(() => undefined)
    await nextTick()
    line.quantity.value = 6
    await nextTick()
    expect(line.now()).toEqual([false, undefined])
  })
  test('a push while an own change is shown ends it: the difference would no longer be theirs', async () => {
    const line = order()
    line.add()
    await nextTick()
    line.quantity.value = 50
    await nextTick()
    expect(line.now()).toEqual([false, undefined])
  })
  test('an act that failed marks nothing later', async () => {
    const line = order()
    expect(() => own(() => { throw new Error('no') })).toThrow('no')
    const refused = own(() => Promise.reject(new Error('refused')))
    await refused.catch(() => undefined)
    jest.advanceTimersByTime(500)
    line.quantity.value = 9
    await nextTick()
    expect(line.now()).toEqual([false, undefined])
  })
})

test('takes a value that can be compared, not an object', () => {
  scope.run(() => {
    // @ts-expect-error an array is never the same as before, whatever stands in it
    useChanged(() => [1, 2])
    useChanged(ref('open'))
  })
})

test('own answers what the act answers', async () => {
  expect(own(() => 3)).toBe(3)
  expect(await own(async () => 'saved')).toBe('saved')
})

test('nothing runs on after the component went', async () => {
  const line = order()
  line.add()
  await nextTick()
  const before = jest.getTimerCount()
  scope.stop()
  expect(jest.getTimerCount()).toBe(before - 1)
  expect(line.now()).toEqual([false, undefined])
})
