// A form that is reset: the browser puts its fields back to what the markup said, which nobody sees in the
// model. Every control shows what the page holds, and what never became a value goes.
import { expect, test } from 'bun:test'
import { defineComponent, h, reactive, type Component } from 'vue'
import { mount, wait } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import Checkbox from '../Checkbox/Checkbox.vue'
import Combobox from '../Combobox/Combobox.vue'
import DateField from '../DateField/DateField.vue'
import Input from '../Input/Input.vue'
import MoneyInput from '../MoneyInput/MoneyInput.vue'
import NumberField from '../NumberField/NumberField.vue'
import RadioGroup from '../RadioGroup/RadioGroup.vue'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import Select from '../Select/Select.vue'
import Slider from '../Slider/Slider.vue'
import Textarea from '../Textarea/Textarea.vue'
import TimeField from '../TimeField/TimeField.vue'

usePopovers()

const options = [{ value: 'post', label: 'Post' }, { value: 'mail', label: 'Email' }]
const controls: Record<string, [Component, unknown, Record<string, unknown>?]> = {
  company: [Input, 'Kranich Werkstatt'], note: [Textarea, 'Use the yard entrance.'], pieces: [NumberField, 12], price: [MoneyInput, 125000], day: [DateField, '2026-12-28'], time: [TimeField, '09:30'],
  discount: [Slider, 15], carrier: [Select, 'mail', { options }], payer: [Combobox, 'mail', { options }], way: [RadioGroup, 'mail', { options }], view: [SegmentedControl, 'mail', { options }], insured: [Checkbox, true, { label: 'Insured' }],
}

function form(onReset?: (model: Record<string, unknown>) => void) {
  const model = reactive(Object.fromEntries(Object.entries(controls).map(([name, [, value]]) => [name, value])))
  const { root } = mount(defineComponent(() => () => h('form', { onReset: () => onReset?.(model) }, Object.entries(controls).map(([name, [control, , more]]) => h(control, { name, ...more, modelValue: model[name], 'onUpdate:modelValue': (value: unknown) => (model[name] = value) })))))
  const element = root.querySelector('form')!
  const shown = () => Object.fromEntries(Object.keys(controls).map((name) => {
    const all = [...element.querySelectorAll<HTMLInputElement>(`[name="${name}"]`)]
    return [name, /radio|checkbox/.test(all[0]!.type) ? all.filter((each) => each.checked).map((each) => each.value).join() : all[0]!.value]
  }))
  return { model, element, shown }
}

test('a reset alone leaves every control with what the page holds', async () => {
  const { element, shown, model } = form()
  const before = [shown(), { ...model }]
  expect(before[0]).toMatchObject({ company: 'Kranich Werkstatt', pieces: '12', price: '1,250.00', day: '12/28/2026', way: 'mail', view: 'mail', carrier: 'mail', payer: 'Email', discount: '15' })
  element.reset()
  await wait(20)
  expect([shown(), { ...model }]).toEqual(before)
})

test('the page sets its values back, and half a date goes with the rest', async () => {
  const { element, shown } = form((model) => Object.assign(model, { company: 'Seidel & Thoma', way: 'post', view: 'post', insured: false, day: null }))
  const day = element.querySelector<HTMLInputElement>('[name="day"]')!
  day.focus()
  day.value = '99.99.'
  day.dispatchEvent(new Event('input', { bubbles: true }))
  day.blur()
  await wait(20)
  expect(shown()['day']).toBe('99.99.')
  element.reset()
  await wait(20)
  expect(shown()).toMatchObject({ company: 'Seidel & Thoma', way: 'post', view: 'post', insured: '', day: '' })
})
