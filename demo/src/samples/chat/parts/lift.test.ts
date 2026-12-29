// The offer to take something back lies where messages come in: it goes when one does, not before it could be read.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { toast, toasts } from '../../../../../ui/Toast/toast'
import type { Message } from '../types'
import { useLift, useRoomForNews, useRoomForOffer, useToastsOver } from './lift'

let scope: EffectScope
const last = ref<Message>()
const message = (id: string, minute: string, thread?: string): Message => ({ id, in: 'drawings', thread, from: 'kofi', at: `2027-01-19T08:${minute}`, text: id })
const shown = (): string[] => toasts.map(({ message: words }) => words)

beforeEach(() => {
  jest.useFakeTimers()
  scope = effectScope()
  last.value = message('a', '40')
  scope.run(() => useRoomForNews(() => last.value))
})
afterEach(() => { scope.stop(); toasts.splice(0); jest.useRealTimers() })

test('a message that comes in sends it away once it was there long enough to be read', async () => {
  toast({ message: 'Sent', key: 'undo', duration: 10_000 })
  toast({ message: 'Saved' })
  last.value = message('b', '53')
  await nextTick()
  expect(shown()).toEqual(['Sent', 'Saved'])
  jest.advanceTimersByTime(4001)
  expect(shown()).toEqual(['Saved'])
})

test('a conversation that comes to the screen under the offer has room for it, until one leaves', async () => {
  const at = ref('seun')
  const room = scope.run(() => useRoomForOffer(() => at.value))!
  expect(room.value).toBe(false)
  toast({ message: 'Done', key: 'undo', duration: 10_000 })
  at.value = 'p1'
  await nextTick()
  expect(room.value).toBe(true)
  toasts.splice(0)
  await nextTick()
  expect(room.value).toBe(true)
  at.value = 'wiebke'
  await nextTick()
  expect(room.value).toBe(false)
})

test('they stand above the field; over the list where there is one to work off, and beside its conversation then', async () => {
  const box = (width: number, height: number): HTMLElement => Object.defineProperties(document.createElement('div'), { offsetWidth: { value: width }, offsetHeight: { value: height } })
  const told: (() => void)[] = []
  const usual = globalThis.ResizeObserver
  globalThis.ResizeObserver = class { constructor(tell: () => void) { told.push(tell) } observe(): void {} disconnect(): void {} unobserve(): void {} } as unknown as typeof ResizeObserver
  try {
    const at = (name: string): string => document.documentElement.style.getPropertyValue(`--ui-toast-${name}`)
    const list = ref<HTMLElement>()
    const [covers, away] = [ref(true), ref(false)]
    scope.run(() => { useLift(ref(box(690, 140)), () => ({ covers: covers.value, away: away.value })); useToastsOver(() => list.value) })
    for (const tell of told) tell()
    // It covers the tabs of a phone, which toasts clear by themselves.
    expect(at('lift')).toBe('calc(140px - var(--ui-sticky-bottom))')
    away.value = true
    await nextTick()
    for (const tell of told) tell()
    expect(at('lift')).toBe('')
    ;[covers.value, away.value] = [false, false]
    await nextTick()
    for (const tell of told) tell()
    expect([at('lift'), at('dock'), at('w')]).toEqual(['140px', '', ''])
    list.value = box(352, 800)
    await nextTick()
    for (const tell of told) tell()
    expect([at('lift'), at('dock'), at('w')]).toEqual(['', '690px', 'calc(352px - 2 * var(--ui-space-4))'])
    scope.stop()
    expect([at('lift'), at('dock'), at('w')]).toEqual(['', '', ''])
  } finally { globalThis.ResizeObserver = usual }
})

test('another conversation, or a message that is taken back, does not', async () => {
  toast({ message: 'Sent', key: 'undo', duration: 10_000 })
  last.value = message('c', '55', 'p1')
  await nextTick()
  last.value = message('b', '30', 'p1')
  await nextTick()
  jest.advanceTimersByTime(4001)
  expect(shown()).toEqual(['Sent'])
})
