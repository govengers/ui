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
  await nextTick()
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

test('a scroll takes nothing back that somebody else has set meanwhile', async () => {
  const { root, value } = slider(12)
  inputs(root)[0]!.dispatchEvent(new Event('pointerdown'))
  await move(inputs(root)[0]!, 5)
  value.value = 10
  await nextTick()
  inputs(root)[0]!.dispatchEvent(new Event('pointercancel'))
  expect(value.value).toBe(10)
})

test('set from elsewhere during a drag: that is what counts, also after one more move', async () => {
  const one = slider(12)
  const input = inputs(one.root)[0]!
  input.dispatchEvent(new Event('pointerdown'))
  await move(input, 5)
  one.value.value = 10
  await nextTick()
  await move(input, 6)
  expect(one.value.value).toBe(6)
  input.dispatchEvent(new Event('pointercancel'))
  await nextTick()
  expect([one.value.value, one.rested]).toEqual([10, []])
  // Two on one place: the pair that came is no longer on one place.
  const two = slider([60, 60])
  const to = inputs(two.root)[1]!
  to.dispatchEvent(new Event('pointerdown'))
  await move(to, 65)
  two.value.value = [40, 80]
  await nextTick()
  await move(to, 70)
  expect(two.value.value).toEqual([40, 70])
  // Also when it came before the first move.
  const early = slider([60, 60])
  inputs(early.root)[1]!.dispatchEvent(new Event('pointerdown'))
  early.value.value = [40, 80]
  await nextTick()
  await move(inputs(early.root)[1]!, 70)
  expect(early.value.value).toEqual([40, 70])
})

test('change says what the person has made: nothing when it was refused, taken back or set from elsewhere', async () => {
  const hold = async ({ root }: { root: HTMLElement }, to: number, meanwhile = () => {}) => {
    const input = inputs(root)[0]!
    input.dispatchEvent(new Event('keydown'))
    await move(input, to)
    input.dispatchEvent(new Event('change', { bubbles: true }))
    meanwhile()
    await nextTick()
    input.dispatchEvent(new Event('keyup'))
    await nextTick()
  }
  const refused = slider(12, { 'onUpdate:modelValue': () => {} })
  await hold(refused, 15)
  expect(refused.rested).toEqual([])
  const pushed = slider(12)
  await hold(pushed, 15, () => { pushed.value.value = 10 })
  expect([pushed.value.value, pushed.rested]).toEqual([10, []])
  await hold(pushed, 12)
  expect(pushed.rested).toEqual([12])
})

test('a word or a figure under the track goes to exactly its value, with the nearer thumb', async () => {
  const words = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.ui-slider__word')]
  const one = slider(12, { max: 30, ticks: [0, 10, 20, 30] })
  words(one.root)[2]!.click()
  await nextTick()
  await nextTick()
  expect([one.value.value, one.rested, document.activeElement === inputs(one.root)[0]]).toEqual([20, [20], true])
  const two = slider([20, 60], { ticks: [0, 50, 100] })
  words(two.root)[1]!.click()
  await nextTick()
  words(two.root)[0]!.click()
  await nextTick()
  expect(two.value.value).toEqual([0, 50])
  const locked = slider(12, { ticks: [0, 50], disabled: true })
  words(locked.root)[1]!.click()
  await nextTick()
  expect(locked.value.value).toBe(12)
})

test('two thumbs on one place: whichever is hit, they can be drawn apart both ways', async () => {
  const { root, value } = slider([60, 60])
  const [from, to] = inputs(root) as [HTMLInputElement, HTMLInputElement]
  to.dispatchEvent(new Event('pointerdown'))
  await move(to, 40)
  expect([value.value, stands(root)]).toEqual([[40, 60], [40, 60]])
  // Firefox: once more after the pointer went up. Then each is itself again.
  to.dispatchEvent(new Event('pointerup'))
  await move(to, 40)
  expect(value.value).toEqual([40, 60])
  await new Promise(done => setTimeout(done))
  await move(to, 30)
  expect(value.value).toEqual([40, 40])
  from.dispatchEvent(new Event('pointerdown'))
  await move(from, 70)
  expect(value.value).toEqual([40, 70])
})

test('a pair the wrong way round is put right', async () => {
  const { root, value } = slider([80, 20])
  expect([stands(root), place(root)]).toEqual([[20, 80], [0.2, 0.8]])
  await move(inputs(root)[0]!, 30)
  expect(value.value).toEqual([30, 80])
})

test('a key that is held down rests once, when it is let go', async () => {
  const { root, value, rested } = slider(12)
  const input = inputs(root)[0]!
  input.dispatchEvent(new Event('keydown'))
  for (const next of [13, 14, 15]) {
    await move(input, next)
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }
  expect([value.value, rested]).toEqual([15, []])
  input.dispatchEvent(new Event('keyup'))
  input.dispatchEvent(new Event('blur'))
  await nextTick()
  expect(rested).toEqual([15])
})

test('id, name and description of the caller arrive: at the one input, or at the row of two', () => {
  const given = { id: 'volume', 'aria-label': 'Volume', 'aria-describedby': 'why' }
  const one = inputs(slider(12, given).root)[0]!
  expect([one.id, one.getAttribute('aria-label'), one.getAttribute('aria-describedby')]).toEqual(['volume', 'Volume', 'why'])
  const two = slider([12, 20], given).root
  const row = two.querySelector('.ui-slider')!
  expect([row.id, row.getAttribute('role'), row.getAttribute('aria-label')]).toEqual(['volume', 'group', 'Volume'])
  expect(inputs(two).map(input => [input.id, input.getAttribute('aria-label'), input.getAttribute('aria-describedby')])).toEqual([['', 'From', 'why'], ['', 'To', 'why']])
})

test('the word of a tick has the room half way to the next one', () => {
  const { root } = slider(1, { min: 0, max: 10, ticks: [{ value: 0, label: 'Off' }, { value: 2, label: 'A little' }, 10] })
  const room = [...root.querySelectorAll<HTMLElement>('.ui-slider__word')].map(word => ['--ui-slider-left', '--ui-slider-right'].map(name => Number(word.style.getPropertyValue(name))))
  // A figure is not broken: it has the whole track.
  expect(room).toEqual([[0, 0.1], [0.1, 0.6], [0, 1]])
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
