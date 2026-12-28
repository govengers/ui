// Slider mounted (D69): one number and two, where each thumb stops, a parent that keeps its value,
// what is said, where the fill begins, and the swipe that turned into a scroll.
import { expect, test } from 'bun:test'
import { h, nextTick, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import Field from '../Field/Field.vue'
import Slider from './Slider.vue'

type Value = number | [number, number]
const inputs = (root: HTMLElement) => [...root.querySelectorAll<HTMLInputElement>('input[type="range"]')]
const stands = (root: HTMLElement) => inputs(root).map(input => input.valueAsNumber)
const place = (root: HTMLElement) => ['--ui-slider-from', '--ui-slider-to'].map(name => Number(root.querySelector<HTMLElement>('.ui-slider')!.style.getPropertyValue(name)))
async function move(input: HTMLInputElement, value: number) {
  input.value = String(value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  await nextTick()
}
function slider(start: Value, props: Record<string, unknown> = {}) {
  const value = ref<Value>(start)
  const rested: Value[] = []
  const view = mount(Slider as Component, () => ({ modelValue: value.value, 'onUpdate:modelValue': (next: Value) => { value.value = next }, onChange: (next: Value) => rested.push(next), ...props }))
  return { root: view.root, value, rested }
}

test('one number: it follows while it moves, and change comes once at rest', async () => {
  const { root, value, rested } = slider(12, { max: 30, format: (each: number) => `${each}%` })
  await move(inputs(root)[0]!, 18)
  expect([value.value, rested, inputs(root)[0]!.getAttribute('aria-valuetext')]).toEqual([18, [], '18%'])
  expect(root.querySelector('.ui-slider__value')!.firstElementChild!.textContent).toBe('18%')
  inputs(root)[0]!.dispatchEvent(new Event('change', { bubbles: true }))
  expect(rested).toEqual([18])
})

test('two thumbs: each stops at the other, and the inputs stand where the model is', async () => {
  const { root, value } = slider([20, 60], { name: 'price' })
  expect(inputs(root).map(input => [input.name, input.dataset['thumb'], input.getAttribute('aria-label')])).toEqual([['price', 'from', 'From'], ['price', 'to', 'To']])
  await move(inputs(root)[0]!, 80)
  expect([value.value, stands(root)]).toEqual([[60, 60], [60, 60]])
  await move(inputs(root)[1]!, 10)
  expect([value.value, stands(root)]).toEqual([[60, 60], [60, 60]])
  await move(inputs(root)[0]!, 30)
  expect([value.value, place(root)]).toEqual([[30, 60], [0.3, 0.6]])
})

test('a parent that keeps its value gets the thumb back', async () => {
  const { root } = slider(40, { 'onUpdate:modelValue': () => {} })
  await move(inputs(root)[0]!, 70)
  expect(stands(root)).toEqual([40])
})

test('the fill begins at zero where zero lies between the ends, else at the edge', () => {
  expect(place(slider(-1, { min: -5, max: 5 }).root)).toEqual([0.4, 0.5])
  expect(place(slider(2.5, { min: -5, max: 5 }).root)).toEqual([0.5, 0.75])
  const edge = slider(75, { min: 50, max: 150 }).root
  expect([place(edge), edge.querySelector('.ui-slider__fill')!.hasAttribute('data-edge')]).toEqual([[0, 0.25], true])
})

test('bins: a bar for each, the highest full, none where nothing lies, and nothing said about them', () => {
  const { root } = slider([20, 60], { bins: [0, 1, 40, 20] })
  const layers = [...root.querySelectorAll('.ui-slider__bins')]
  expect(layers.map(layer => layer.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
  expect([...layers[0]!.querySelectorAll('i')].map(bar => bar.style.height)).toEqual(['0%', '6%', '100%', '50%'])
  expect(slider(20).root.querySelector('.ui-slider__bins')).toBeNull()
})

test('a swipe that became a scroll puts the value back, and nothing has rested', async () => {
  const { root, value, rested } = slider(12)
  const input = inputs(root)[0]!
  input.dispatchEvent(new Event('pointerdown'))
  await move(input, 5)
  expect(value.value).toBe(5)
  input.dispatchEvent(new Event('pointercancel'))
  await nextTick()
  expect([value.value, stands(root), rested]).toEqual([12, [12], []])
})

test('a Field names one thumb by its label and two by its legend, and its error reaches them', () => {
  const field = (group: boolean, modelValue: Value) => mount(Field as Component, () => ({ label: 'Discount', group, error: 'Too much.' }), { default: () => h(Slider as Component, { modelValue }) }).root
  const one = field(false, 24)
  expect(inputs(one)[0]!.labels![0]!.textContent).toContain('Discount')
  const two = field(true, [24, 30])
  expect(two.querySelector('legend')!.textContent).toContain('Discount')
  for (const input of [...inputs(one), ...inputs(two)]) {
    const said = input.getAttribute('aria-describedby')!.split(' ').map(id => document.getElementById(id)!.textContent).join(' ')
    expect([input.getAttribute('aria-invalid'), said]).toEqual(['true', expect.stringContaining('Too much.')])
  }
})
