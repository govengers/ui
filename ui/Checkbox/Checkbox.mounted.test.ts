// Checkbox mounted (D69): both models, a change the parent does not take, the mixed state, what a
// form and a screen reader are told, and who gets to see the tick being drawn.
import { expect, test } from 'bun:test'
import { h, nextTick, reactive, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import Field from '../Field/Field.vue'
import Checkbox from './Checkbox.vue'

const box = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type="checkbox"]')!
const press = async (root: HTMLElement) => {
  box(root).click()
  await nextTick()
  await nextTick()
}

test('a boolean model and an array model', async () => {
  const on = ref<unknown>(false)
  const view = mount(Checkbox as Component, () => ({ modelValue: on.value, value: 'sms', 'onUpdate:modelValue': (value: unknown) => { on.value = value } }))
  await press(view.root)
  expect(on.value).toBe(true)
  on.value = ['mail']
  await nextTick()
  expect(box(view.root).checked).toBe(false)
  await press(view.root)
  expect(on.value).toEqual(['mail', 'sms'])
  await press(view.root)
  expect(on.value).toEqual(['mail'])
})

test('a parent that keeps its value gets its box back, the dash too', async () => {
  const props = reactive({ modelValue: false, indeterminate: false })
  const asked: unknown[] = []
  const view = mount(Checkbox as Component, () => ({ ...props, 'onUpdate:modelValue': (value: unknown) => asked.push(value) }))
  await press(view.root)
  expect(asked).toEqual([true])
  expect(box(view.root).checked).toBe(false)
  props.indeterminate = true
  await nextTick()
  await press(view.root)
  expect([box(view.root).checked, box(view.root).indeterminate]).toEqual([false, true])
})

test('the tick is drawn for the person who ticks, not for a push', async () => {
  const on = ref(false)
  const view = mount(Checkbox as Component, () => ({ modelValue: on.value, 'onUpdate:modelValue': (value: boolean) => { on.value = value } }))
  const drawn = () => view.root.querySelector('svg')!.hasAttribute('data-drawn')
  expect(drawn()).toBe(false)
  await press(view.root)
  expect(drawn()).toBe(true)
  on.value = false
  await nextTick()
  expect(drawn()).toBe(false)
})

test('the name is the label alone; description and error describe it', async () => {
  const view = mount(Checkbox as Component, () => ({ label: 'Pallet labels', description: 'Printed at dock 4', error: 'Choose the ferry first.', required: true }))
  const input = box(view.root)
  const text = (ids: string | null) => ids!.split(' ').map(id => view.root.querySelector(`#${id}`)!.textContent!.trim())
  expect(text(input.getAttribute('aria-labelledby'))).toEqual(['Pallet labels *'])
  expect(text(input.getAttribute('aria-describedby'))).toEqual(['Choose the ferry first.', 'Printed at dock 4'])
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.required).toBe(true)
  expect(input.validity.valueMissing).toBe(true)
})

test('in a Field group the boxes take its error, never its required', async () => {
  const view = mount(Field as Component, () => ({ label: 'Papers', group: true, required: true, error: 'Choose one.' }), { default: () => h(Checkbox as Component, { label: 'Delivery note' }) })
  expect(box(view.root).required).toBe(false)
  expect(box(view.root).getAttribute('aria-invalid')).toBe('true')
  expect(view.root.querySelector('legend')!.textContent).toContain('Papers')
})
