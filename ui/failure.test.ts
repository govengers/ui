// failure (D69): the notice of a list that failed stays through "Try again", until rows came.
import { expect, test } from 'bun:test'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { useFailure } from './failure'

function list(error?: Error) {
  const read = { error: shallowRef<Error | undefined>(error), stale: ref(false), items: shallowRef<string[]>([]) }
  const { failure, trying } = effectScope().run(() => useFailure(read))!
  return { ...read, now: async () => { await nextTick(); return [failure.value, trying.value] } }
}
const lost = new Error('no answer')

test('says nothing while nothing failed', async () => {
  const read = list()
  read.items.value = ['2026-0417']
  expect(await read.now()).toEqual([undefined, false])
})

test('stays while it is tried again, also where the rows never counted as stale, and goes with new ones', async () => {
  const read = list()
  read.error.value = lost
  expect(await read.now()).toEqual([lost, false])
  read.error.value = undefined
  expect(await read.now()).toEqual([lost, true])
  read.items.value = ['2026-0417']
  expect(await read.now()).toEqual([undefined, false])
})

test('failed again it says the new reason, and rows of the search before do not take it away', async () => {
  const read = list(lost)
  const again = new Error('too many tries')
  read.stale.value = true
  read.error.value = undefined
  read.items.value = ['of the search before']
  expect(await read.now()).toEqual([lost, true])
  read.error.value = again
  expect(await read.now()).toEqual([again, false])
})

test('one notice for several reads: tried again once all that failed are, and gone with the last of them', async () => {
  const [orders, sums] = [{ error: shallowRef<Error>(), stale: ref(false), items: shallowRef<string[]>([]) }, { error: shallowRef<Error>(), stale: ref(false), data: shallowRef<object>() }]
  const { failure, trying } = effectScope().run(() => useFailure(orders, sums))!
  const now = async () => { await nextTick(); return [failure.value, trying.value] }
  const other = new Error('too many tries')
  orders.error.value = lost
  sums.error.value = other
  expect(await now()).toEqual([lost, false])
  orders.error.value = undefined
  expect(await now()).toEqual([lost, false])
  sums.error.value = undefined
  expect(await now()).toEqual([lost, true])
  orders.items.value = ['2026-0417']
  expect(await now()).toEqual([other, true])
  sums.data.value = {}
  expect(await now()).toEqual([undefined, false])
})
