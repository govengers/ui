// Stepper mounted (D69, D96): Continue stays enabled; a click while `canContinue` is false emits
// `blocked`, not `update:modelValue`, and the focus goes to the field the page marked.
// A new step's content comes from the side it lies on (D121) in the same element, so typed text stays.
import { afterEach, expect, test } from 'bun:test'
import { h, ref, type Component } from 'vue'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import Stepper from './Stepper.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

test('a Continue click while canContinue is false emits blocked and moves nowhere', async () => {
  const canContinue = ref(false)
  const error = ref<string>()
  const blocked: unknown[] = []
  const moved: string[] = []
  view = mount(Stepper as Component, () => ({
    steps: [{ key: 'source', title: 'Source' }, { key: 'review', title: 'Review' }],
    modelValue: 'source',
    canContinue: canContinue.value,
    onBlocked: () => {
      blocked.push(true)
      error.value = 'This name is taken.'
    },
    'onUpdate:modelValue': (key: string) => moved.push(key),
  }), {
    default: () => h(Field, { label: 'Name', error: error.value }, () => h(Input, { name: 'exportName' })),
  })
  await settle(1)
  const next = view.root.querySelector<HTMLButtonElement>('[data-action="continue"]')
  expect(next?.disabled).toBe(false)
  next?.click()
  await settle(1)
  expect(blocked).toHaveLength(1)
  expect(moved).toEqual([])
  expect(document.activeElement).toBe(view.root.querySelector('input[name="exportName"]'))

  canContinue.value = true
  await settle(1)
  next?.click()
  await settle(1)
  expect(blocked).toHaveLength(1)
  expect(moved).toEqual(['review'])
})

test('next and back name the side until the animation ends; what was typed stays', async () => {
  const step = ref('a')
  const steps = ref([{ key: 'a', title: 'A' }, { key: 'b', title: 'B' }, { key: 'c', title: 'C' }])
  view = mount(Stepper as Component, () => ({ steps: steps.value, modelValue: step.value }), {
    default: () => [h('input', { name: 'note' }), h('span', { class: 'child' })],
  })
  await settle(1)
  const panel = view.root.querySelector<HTMLElement>('.ui-stepper__panel')!
  const content = panel.querySelector<HTMLElement>('.ui-stepper__content')!
  const input = panel.querySelector<HTMLInputElement>('input')!
  expect(panel.dataset.turn).toBeUndefined()
  input.value = 'typed'

  step.value = 'b'
  await settle(1)
  expect(panel.dataset.turn).toBe('next')
  // A spinner or a skeleton inside the step ends its own animation, not the step's.
  content.querySelector('.child')!.dispatchEvent(new Event('animationend', { bubbles: true }))
  await settle(1)
  expect(panel.dataset.turn).toBe('next')
  content.dispatchEvent(new Event('animationend', { bubbles: true }))
  await settle(1)
  expect(panel.dataset.turn).toBeUndefined()

  step.value = 'a'
  await settle(1)
  expect(panel.dataset.turn).toBe('back')
  content.dispatchEvent(new Event('animationcancel', { bubbles: true }))
  await settle(1)
  expect(panel.dataset.turn).toBeUndefined()
  expect(panel.querySelector('input')).toBe(input)
  expect(input.value).toBe('typed')

  // A step put before the current one changes its number, not its content.
  steps.value = [{ key: 'first', title: 'First' }, ...steps.value]
  await settle(1)
  expect(panel.dataset.turn).toBeUndefined()
})
