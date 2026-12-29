// CheckboxGroup mounted (D69): one array, and the box above that says all, some or none of those that can be changed.
import { expect, test } from 'bun:test'
import { nextTick, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import CheckboxGroup from './CheckboxGroup.vue'

const options = [{ value: 'note', label: 'Delivery note' }, { value: 'labels', label: 'Pallet labels' }, { value: 'invoice', label: 'Invoice', disabled: true }]
const boxes = (root: HTMLElement) => [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
const look = (root: HTMLElement) => boxes(root).map(box => (box.indeterminate ? '-' : box.checked ? 'x' : '.')).join('')
function group(start: (string | number)[], props: Record<string, unknown> = {}) {
  const value = ref(start)
  const { root } = mount(CheckboxGroup as Component, () => ({ modelValue: value.value, options, name: 'papers', 'onUpdate:modelValue': (next: (string | number)[]) => { value.value = next }, ...props }))
  return { root, value, press: async (index: number) => { boxes(root)[index]!.click(); await nextTick(); await nextTick() } }
}

test('the box above: mixed, all, none; a press ticks the rest, then clears', async () => {
  const { root, value, press } = group(['labels'], { all: 'All papers' })
  expect(look(root)).toBe('-.x.')
  await press(0)
  expect([look(root), value.value]).toEqual(['xxx.', ['note', 'labels']])
  await press(0)
  expect([look(root), value.value]).toEqual(['....', []])
  await press(1)
  expect([look(root), value.value]).toEqual(['-x..', ['note']])
})

test('what is disabled keeps its state, and so does a value that is no option', async () => {
  const { root, value, press } = group(['invoice', 'old'], { all: 'All papers' })
  expect(look(root)).toBe('...x')
  await press(0)
  expect([look(root), value.value]).toEqual(['xxxx', ['note', 'labels', 'invoice', 'old']])
  await press(0)
  expect(value.value).toEqual(['invoice', 'old'])
})

test('with all of them locked the box above says how they stand', () => {
  const locked = options.map(option => ({ ...option, disabled: true }))
  expect(look(group(['note', 'labels', 'invoice'], { all: 'All papers', options: locked }).root)).toBe('xxxx')
  expect(look(group(['note'], { all: 'All papers', options: locked }).root)).toBe('-x..')
})

test('without `all` only the boxes; the values come in the order of the options', async () => {
  const { root, value, press } = group(['labels'])
  expect(boxes(root).map(box => [box.name, box.value])).toEqual([['papers', 'note'], ['papers', 'labels'], ['papers', 'invoice']])
  await press(0)
  expect(value.value).toEqual(['note', 'labels'])
})

test('a parent that keeps its value gets every box back', async () => {
  const { root, press } = group(['labels'], { all: 'All papers', 'onUpdate:modelValue': () => {} })
  await press(0)
  expect(look(root)).toBe('-.x.')
  await press(1)
  expect(look(root)).toBe('-.x.')
})

test('nothing to tick, no box for all of it', () => {
  expect(boxes(group([], { all: 'All papers', options: [] }).root)).toEqual([])
})
