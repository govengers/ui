// selection: ranges as people know them from their files, and what a filter or another page leaves alone.
import { expect, test } from 'bun:test'
import { nextTick, ref } from 'vue'
import { useSelection } from './selection'

type Key = string | number

const order = ['a', 'b', 'c', 'd', 'e', 'f']
const ticked = (start: Key[] = []) => {
  const selected = ref<Key[]>(start)
  return { selected, ...useSelection(selected, () => order) }
}

test('a range goes from the last tick to the row, in both directions, and gives back what it no longer covers', () => {
  const { selected, toggle, extend } = ticked()
  toggle('c')
  extend('e')
  expect(selected.value).toEqual(['c', 'd', 'e'])
  extend('d')
  expect(selected.value).toEqual(['c', 'd'])
  extend('a')
  expect([...selected.value].sort()).toEqual(['a', 'b', 'c'])
})

test('a range from a row that was cleared clears, and leaves the others', () => {
  const { selected, toggle, extend } = ticked([...order, 'other page'])
  toggle('b')
  extend('d')
  expect(selected.value).toEqual(['a', 'e', 'f', 'other page'])
})

test('a range does not go on after somebody else changed the selection', () => {
  const { selected, toggle, extend } = ticked()
  toggle('a')
  extend('c')
  selected.value = []
  extend('e')
  expect(selected.value).toEqual(['e'])
})

test('a range does not go on either when the page changes its list in place', () => {
  const { selected, toggle, extend } = ticked()
  toggle('a')
  extend('c')
  selected.value.splice(0, Infinity, 'd')
  extend('e')
  expect(selected.value).toEqual(['d', 'e'])
})

test('nor when it is emptied and put back in one go', () => {
  const { selected, toggle, extend, anchor } = ticked()
  toggle('b')
  extend('c')
  selected.value = []
  selected.value = ['b', 'c']
  expect(anchor()).toBeUndefined()
  extend('e')
  expect(selected.value).toEqual(['b', 'c', 'e'])
})

test('nor when what was ticked is put back after somebody emptied it', async () => {
  const { selected, toggle, extend, last, anchor } = ticked()
  toggle('b')
  extend('c')
  await nextTick()
  expect(anchor()).toBe('c')
  selected.value = []
  await nextTick()
  selected.value = ['b', 'c']
  await nextTick()
  expect([anchor(), last()]).toEqual([undefined, 'c'])
  extend('e')
  expect(selected.value).toEqual(['b', 'c', 'e'])
})

test('with the keys a range starts at the row that has the focus', () => {
  const { selected, toggle, step } = ticked()
  toggle('a')
  step('c', 'd')
  step('d', 'e')
  expect(selected.value).toEqual(['a', 'c', 'd', 'e'])
  step('e', 'd')
  expect(selected.value).toEqual(['a', 'c', 'd'])
})

test('all, some, none; all of them twice is none, and other pages stay', () => {
  const { selected, tickedOf, toggleAll, toggle } = ticked(['other page'])
  expect(tickedOf(order)).toBe('none')
  toggle('b')
  expect(tickedOf(order)).toBe('some')
  toggleAll(order)
  expect(tickedOf(order)).toBe('all')
  toggleAll(order)
  expect(selected.value).toEqual(['other page'])
})

test('a range that goes on after a group was folded keeps what it took in there', () => {
  const selected = ref<string[]>([])
  const order = ref(['a', 'b', 'c', 'd'])
  const { toggle, extend } = useSelection(selected, () => order.value)
  toggle('a')
  extend('c')
  order.value = ['a', 'd']
  extend('d')
  expect([...selected.value].sort()).toEqual(['a', 'b', 'c', 'd'])
  toggle('d')
  order.value = ['a', 'b', 'c', 'd']
  extend('b')
  expect(selected.value).toEqual(['a'])
})

test('a key that cannot be ticked is left out of a range, of all, and of what all means', () => {
  const selected = ref<Key[]>([])
  const { toggle, extend, step, toggleAll, tickedOf } = useSelection(selected, () => order, (key: Key) => key !== 'c')
  toggle('c')
  expect(selected.value).toEqual([])
  toggle('a')
  extend('d')
  expect(selected.value).toEqual(['a', 'b', 'd'])
  step('d', 'c')
  expect(selected.value).toEqual(['a', 'b', 'd'])
  toggleAll(order)
  expect([selected.value.includes('c'), tickedOf(order)]).toEqual([false, 'all'])
  toggleAll(order)
  expect(selected.value).toEqual([])
})
