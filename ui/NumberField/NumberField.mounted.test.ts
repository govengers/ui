// NumberField, mounted: typing, buttons, keys, packs and limits, alone and in a Field.
import { expect, jest, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import { fill } from '../agent/act'
import Field from '../Field/Field.vue'
import NumberField from './NumberField.vue'

function show(props: Record<string, unknown> = {}, label?: string) {
  const value = ref<number | null>((props['modelValue'] as number | undefined) ?? null)
  const done: (number | null)[] = []
  const field = () => h(NumberField as Component, { name: 'it', 'aria-label': label ? undefined : 'Castors', ...props, modelValue: value.value, 'onUpdate:modelValue': (next: number | null) => (value.value = next), onChange: (next: number | null) => done.push(next) })
  const { root } = mount(defineComponent(() => () => h('form', [label ? h(Field as Component, { label }, { default: field }) : field()])))
  const input = root.querySelector('input')!
  return {
    root, value, done, input,
    button: (name: string) => root.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!,
    async type(text: string, leave = true) {
      input.focus()
      await settle(1)
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await settle(1)
      if (leave) input.blur()
      await settle(1)
    },
  }
}

test('reads what is typed in the own way of people and writes it like the page', async () => {
  const { value, input, type, done } = show({ digits: 1, unit: 'm' })
  await type('1234,5')
  expect([value.value, input.value, input.getAttribute('aria-valuetext'), done]).toEqual([1234.5, '1,234.5', '1,234.5 m', [1234.5]])
  await type('')
  expect([value.value, input.value]).toEqual([null, ''])
})

test('minus and plus step without dust, stop at the limits and are named after the field', async () => {
  const { value, button, done } = show({ modelValue: 0.1, step: 0.1, min: 0, max: 0.4 })
  button('Increase Castors').click()
  button('Increase Castors').click()
  await settle(1)
  expect(value.value).toBe(0.3)
  button('Increase Castors').click()
  button('Increase Castors').click()
  await settle(1)
  expect([value.value, button('Increase Castors').getAttribute('aria-disabled'), button('Decrease Castors').getAttribute('aria-disabled')]).toEqual([0.4, 'true', null])
  expect(done).toEqual([0.2, 0.3, 0.4])
})

test('held down it goes on, faster and faster, and says once that it is done', async () => {
  jest.useFakeTimers()
  const { value, button, done } = show({ modelValue: 0 })
  const plus = button('Increase Castors')
  plus.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  jest.advanceTimersByTime(499)
  expect(value.value).toBe(0)
  jest.advanceTimersByTime(1)
  expect(value.value).toBe(1)
  jest.advanceTimersByTime(1500)
  const reached = value.value!
  expect(reached).toBeGreaterThan(15)
  plus.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  plus.click() // The click that ends a hold is no step of its own.
  jest.advanceTimersByTime(1000)
  expect([value.value, done]).toEqual([reached, [reached]])
  // A finger that scrolls away.
  plus.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  plus.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))
  jest.advanceTimersByTime(1000)
  expect(value.value).toBe(reached)
})

test('packs: a typed number becomes whole ones and the Field says so, until the next change', async () => {
  const { root, value, input, type, button } = show({ pack: 12, min: 0, max: 90, unit: 'pcs' }, 'Castors')
  await type('20')
  const note = (): string => root.querySelector('.ui-field__note')?.textContent ?? ''
  expect([value.value, input.value, note()]).toEqual([24, '24', 'Rounded to 24 pcs: it comes in packs of 12.'])
  button('Increase Castors').click()
  await settle(1)
  expect([value.value, note()]).toEqual([36, ''])
  expect(show({ pack: 12 }).root.querySelector('.ui-number__note')).toBeNull()
})

test('half a piece is rounded, and said', async () => {
  const { root, value, type } = show({}, 'Castors')
  await type('2.5')
  expect([value.value, root.querySelector('.ui-field__note')!.textContent]).toEqual([3, 'Rounded to 3.'])
  await type('7')
  expect(root.querySelector('.ui-field__note')).toBeNull()
})

test('beyond a limit it stays as typed and is refused; no number is no value', async () => {
  const { root, value, input, type } = show({ min: 0, max: 90, unit: 'pcs' }, 'Castors')
  const said = (): string => root.querySelector('.ui-field__error')?.textContent ?? ''
  await type('120')
  expect([value.value, input.value, said()]).toEqual([120, '120', 'At most 90 pcs.'])
  await type('about 40')
  expect([value.value, input.value, said()]).toEqual([null, 'about 40', 'Write a number.'])
  await type('40')
  expect([value.value, said()]).toEqual([40, ''])
})

test('the keys: a step, ten, the signs of the buttons, and a minus where it belongs to the number', async () => {
  const counted = show({ modelValue: 5, min: 0 })
  for (const [name, init] of [['ArrowUp', {}], ['PageUp', {}], ['ArrowDown', { shiftKey: true }], ['+', {}], ['+', {}], ['-', {}]] as const) key(counted.input, name, init)
  expect(counted.value.value).toBe(7)
  key(counted.input, 'ArrowDown', { altKey: true })
  expect(counted.value.value).toBe(7)
  const signed = show({ modelValue: 5 })
  expect(key(signed.input, '-').defaultPrevented).toBe(false)
  expect(key(show({ modelValue: 5, min: 0, buttons: false }).input, '+').defaultPrevented).toBe(false)
})

test('Enter takes the number before the form is sent; a wheel does nothing', async () => {
  const { input, type, value } = show({ pack: 10 })
  await type('14', false)
  expect(value.value).toBe(14)
  key(input, 'Enter')
  expect(value.value).toBe(20)
  input.dispatchEvent(new Event('wheel', { bubbles: true }))
  expect([value.value, input.type]).toEqual([20, 'text'])
})

test('read only has no buttons, disabled ones do nothing', async () => {
  expect(show({ modelValue: 5, readonly: true }).root.querySelectorAll('button').length).toBe(0)
  const { root, value, input } = show({ modelValue: 5, disabled: true })
  for (const button of root.querySelectorAll('button')) button.click()
  key(input, 'ArrowUp')
  expect([value.value, root.querySelectorAll('button:disabled').length]).toEqual([5, 2])
})

test('is a spinbutton with its value and limits', () => {
  const { input } = show({ modelValue: 24, min: 0, max: 90, unit: 'pcs' })
  expect(['role', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext', 'inputmode'].map((name) => input.getAttribute(name))).toEqual(['spinbutton', '24', '0', '90', '24 pcs', 'numeric'])
  expect(document.getElementById(input.getAttribute('aria-describedby')!)!.textContent).toBe('pcs')
})

test('an assistant fills it like a person: whole packs, sent once', async () => {
  const { input, value, done } = show({ pack: 12 })
  expect(await fill(input, '20')).toBeUndefined()
  expect([value.value, input.value, done]).toEqual([24, '24', [24]])
})
