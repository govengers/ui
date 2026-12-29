// SegmentedControl mounted (D69): the choice and its type, a choice the parent does not take, names,
// whom the marker slides for, and the step to the tight form and back.
import { expect, test } from 'bun:test'
import { h, nextTick, ref, type Component } from 'vue'
import { mount } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import Field from '../Field/Field.vue'
import SegmentedControl from './SegmentedControl.vue'

const options = [{ value: 7, label: 'Week', icon: 'list' }, { value: 30, label: 'Month', icon: 'calendar' }, { value: 365, label: 'Year' }]
const radios = (root: HTMLElement) => [...root.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
const chosen = (root: HTMLElement) => radios(root).findIndex(radio => radio.checked)
const group = (root: HTMLElement) => root.querySelector<HTMLElement>('.ui-segmented')!

test('a press emits the value in its own type and the marker slides there', async () => {
  const days = ref<number | null>(7)
  const view = mount(SegmentedControl as Component, () => ({ modelValue: days.value, options, label: 'Period', 'onUpdate:modelValue': (value: number) => { days.value = value } }))
  expect([chosen(view.root), group(view.root).getAttribute('role'), group(view.root).getAttribute('aria-label')]).toEqual([0, 'radiogroup', 'Period'])
  radios(view.root)[2]!.click()
  await nextTick()
  expect(days.value).toBe(365)
  expect([group(view.root).style.getPropertyValue('--ui-segmented-at'), group(view.root).hasAttribute('data-slides')]).toEqual(['2', true])
  // An arrow key goes there without the way.
  radios(view.root)[1]!.dispatchEvent(new Event('keydown', { bubbles: true }))
  radios(view.root)[0]!.click()
  await nextTick()
  expect([days.value, group(view.root).hasAttribute('data-slides'), group(view.root).hasAttribute('data-keys')]).toEqual([7, false, true])
  // From the address or a push it stands there at once; without a choice there is no marker.
  days.value = 30
  await nextTick()
  expect([chosen(view.root), group(view.root).hasAttribute('data-slides')]).toEqual([1, false])
  days.value = null
  await nextTick()
  expect(view.root.querySelector('.ui-segmented__marker')).toBeNull()
})

test('the marker of a chosen option that is locked steps back with it', () => {
  const marker = (modelValue: number) => mount(SegmentedControl as Component, () => ({ modelValue, options: [{ value: 7, label: 'Week' }, { value: 30, label: 'Month', disabled: true }] })).root.querySelector('.ui-segmented__marker')!
  expect([marker(7), marker(30)].map(each => each.hasAttribute('data-disabled'))).toEqual([false, true])
})

test('a parent that keeps its value gets its choice back', async () => {
  const asked: number[] = []
  const view = mount(SegmentedControl as Component, () => ({ modelValue: 7, options, 'onUpdate:modelValue': (value: number) => asked.push(value) }))
  radios(view.root)[1]!.click()
  await nextTick()
  await nextTick()
  expect([asked, chosen(view.root)]).toEqual([[30], 0])
})

test('icons alone keep their names; an option without an icon keeps its word', () => {
  const view = mount(SegmentedControl as Component, () => ({ modelValue: 7, options, iconOnly: true }))
  expect(radios(view.root).map(radio => radio.labels![0]!.textContent!.trim())).toEqual(['Week', 'Month', 'Year'])
  expect([...view.root.querySelectorAll('.ui-visually-hidden')].map(name => name.textContent)).toEqual(['Week', 'Month'])
})

test('in a Field group the legend is the name, and required and error reach the radios', () => {
  const view = mount(Field as Component, () => ({ label: 'Period', group: true, required: true, error: 'Choose one.' }), { default: () => h(SegmentedControl as Component, { options }) })
  expect(group(view.root).hasAttribute('role')).toBe(false)
  expect(radios(view.root).every(radio => radio.required && radio.getAttribute('aria-invalid') === 'true')).toBe(true)
})

test('too little room: the tight form, and back once the widest word fits again', async () => {
  const view = mount(SegmentedControl as Component, () => ({ modelValue: 7, options }))
  // Its box: 330 px with every word in one line, else the room it is given.
  let room = 300
  Object.defineProperty(group(view.root), 'offsetWidth', { get: () => (group(view.root).hasAttribute('data-measured') ? 330 : Math.min(room, 330)) })
  const tight = async (now: number) => {
    room = now
    TestResizeObserver.last!.report()
    await new Promise(requestAnimationFrame)
    await nextTick()
    return group(view.root).hasAttribute('data-tight')
  }
  expect([await tight(300), await tight(320), await tight(330), await tight(329)]).toEqual([true, true, false, false])
  expect(await tight(320)).toBe(true)
  // The same width in both forms, so that the form never decides about itself.
  expect(group(view.root).style.getPropertyValue('--ui-segmented-needed')).toBe('330px')
  expect(group(view.root).hasAttribute('data-measured')).toBe(false)
})

test('the focus is on the choice: it goes back with one the parent did not take, and on with one it took later', async () => {
  const model = ref<string | number>(7)
  const view = mount(SegmentedControl as Component, () => ({ modelValue: model.value, options }))
  await nextTick()
  const on = () => [radios(view.root).findIndex(radio => radio.checked), radios(view.root).indexOf(document.activeElement as HTMLInputElement)]
  radios(view.root)[1]!.focus()
  radios(view.root)[1]!.click()
  await nextTick()
  await nextTick()
  expect(on()).toEqual([0, 0])
  model.value = options[1]!.value
  await nextTick()
  expect(on()).toEqual([1, 1])
})
