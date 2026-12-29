// The offer to take something back lies where messages come in: it goes when one does, not before it could be read.
import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { toast, toasts } from '../../../../../ui/Toast/toast'
import type { Message } from '../types'
import { useRoomForNews } from './lift'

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

test('another conversation, or a message that is taken back, does not', async () => {
  toast({ message: 'Sent', key: 'undo', duration: 10_000 })
  last.value = message('c', '55', 'p1')
  await nextTick()
  last.value = message('b', '30', 'p1')
  await nextTick()
  jest.advanceTimersByTime(4001)
  expect(shown()).toEqual(['Sent'])
})
