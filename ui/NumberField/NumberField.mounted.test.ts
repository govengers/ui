// NumberField, mounted: typing, buttons, keys, packs and limits, alone and in a Field.
import { expect, jest, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { key, mount, pressAway, settle } from '../../scripts/test/mount'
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

test('packs: buttons and typing agree, whatever the step says; the most is the last whole pack', async () => {
  const { root, value, input, type, button, done } = show({ modelValue: 24, pack: 12, step: 1, max: 90, unit: 'pcs' }, 'Castors')
  button('Increase Castors').click()
  await settle(1)
  expect([value.value, input.getAttribute('aria-valuemax')]).toEqual([36, '84'])
  await type('90')
  expect([input.value, root.querySelector('.ui-field__error')!.textContent, done]).toEqual(['90', 'At most 84 pcs: it comes in packs of 12.', [36]])
})

test('a part of a pack is a pack, a part of a piece too, however small', async () => {
  for (const text of ['12.4', '12.0001']) {
    const { root, input, type } = show({ pack: 12, unit: 'pcs' }, 'Castors')
    await type(text)
    expect([input.value, root.querySelector('.ui-field__note')!.textContent]).toEqual(['24', 'Rounded to 24 pcs: it comes in packs of 12.'])
  }
  const { root, input, type, done } = show({ pack: 12, max: 90, unit: 'pcs' }, 'Castors')
  await type('84.4')
  expect([input.value, root.querySelector('.ui-field__error')!.textContent, root.querySelector('.ui-field__note'), done]).toEqual(['84.4', 'At most 84 pcs: it comes in packs of 12.', null, []])
})

test('packs: what is counted is said when the typing pauses, and plus goes on from what stands there', async () => {
  const { root, value, type, button } = show({ pack: 12, unit: 'pcs' }, 'Castors')
  const note = (): string => root.querySelector('.ui-field__note')?.textContent ?? ''
  await type('25', false)
  expect([value.value, note()]).toEqual([36, ''])
  await new Promise((resolve) => setTimeout(resolve, 520))
  expect(note()).toBe('Rounded to 36 pcs: it comes in packs of 12.')
  button('Increase Castors').click()
  await settle(1)
  expect([value.value, note()]).toEqual([36, ''])
  await type('25', false)
  button('Decrease Castors').click()
  await settle(1)
  expect(value.value).toBe(24)
})

test('a unit without a number is none', async () => {
  const { root, value, type } = show({ modelValue: 24, unit: 'pcs' }, 'Castors')
  await type('pcs')
  expect([value.value, root.querySelector('.ui-field__error')!.textContent]).toEqual([null, 'Write a number.'])
})

test('a thousand of another language is not silently one; percent of percent is not guessed', async () => {
  const pieces = show({}, 'Castors')
  await pieces.type('1.000')
  expect([pieces.value.value, pieces.root.querySelector('.ui-field__note')!.textContent]).toEqual([1, 'Read as 1, not as 1,000.'])
  const percent = show({ unit: '%', digits: 1 })
  await percent.type('20-2%')
  expect(percent.value.value).toBeNull()
  await percent.type('20-2')
  expect(percent.value.value).toBe(18)
})

test('a key takes away nothing that it cannot read', async () => {
  const { root, input, type } = show({ modelValue: 2.75, step: 0.25, unit: 'h' }, 'Hours')
  await type('2:30', false)
  key(input, 'ArrowUp')
  await settle(1)
  expect([input.value, root.querySelector('.ui-field__error')!.textContent]).toEqual(['2:30', 'Write a number.'])
})

test('above the limit plus does nothing, minus comes back to it', async () => {
  const { value, input, type, button } = show({ min: 0, max: 90 })
  await type('200')
  button('Increase Castors').click()
  key(input, 'ArrowUp')
  await settle(1)
  expect(value.value).toBe(200)
  button('Decrease Castors').click()
  await settle(1)
  expect(value.value).toBe(90)
})

test('what the field refuses is never told as done: nobody saves it', async () => {
  const { value, type, done } = show({ modelValue: 2.75, step: 0.25, min: 0, max: 24, unit: 'h' }, 'Hours')
  await type('25')
  await type('about 3')
  await type('15 MIN')
  expect([value.value, done]).toEqual([null, []])
  // The last one that was told still counts, so emptying it is news.
  await type('')
  await type('3 h')
  expect(done).toEqual([null, 3])
})

test('an empty one that is needed is not told either', async () => {
  const { type, done, button } = show({ modelValue: 4, required: true })
  await type('')
  expect(done).toEqual([])
  button('Increase Castors').click()
  await settle(1)
  expect(done).toEqual([1])
})

test('Discard takes away what was typed and is no value', async () => {
  const { root, input, type } = show({}, 'Castors')
  await type('about 40')
  // As DetailForm says it; the value was empty before and is empty now.
  root.querySelector('form')!.dispatchEvent(new Event('reset', { bubbles: true }))
  await settle(1)
  expect([input.value, root.querySelector('.ui-field__error')]).toEqual(['', null])
})

test('half a piece is rounded, and said', async () => {
  const { root, value, type } = show({}, 'Castors')
  await type('2.5')
  expect([value.value, root.querySelector('.ui-field__note')!.textContent]).toEqual([3, 'Rounded to 3.'])
  await type('7')
  expect(root.querySelector('.ui-field__note')).toBeNull()
})

test('the line that says so comes once the press that left the field has landed', async () => {
  const { root, value, type } = show({}, 'Castors')
  await type('2.5', false)
  await pressAway(root, () => expect([value.value, root.querySelector('.ui-field__note')]).toEqual([3, null]))
  expect(root.querySelector('.ui-field__note')!.textContent).toBe('Rounded to 3.')
})

test('whole pieces by button, a part of one by hand', async () => {
  const { value, input, type, button } = show({ maxDigits: 3 })
  await type('2.5')
  expect([value.value, input.value]).toEqual([2.5, '2.5'])
  button('Increase Castors').click()
  await settle(1)
  expect([value.value, input.value]).toEqual([3.5, '3.5'])
  await type('7')
  expect(input.value).toBe('7')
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

test('the keys: a step, ten; plus and minus are typed', async () => {
  const { input, value } = show({ modelValue: 5, min: 0 })
  for (const [name, init] of [['ArrowUp', {}], ['PageUp', {}], ['ArrowDown', { shiftKey: true }]] as const) key(input, name, init)
  expect(value.value).toBe(6)
  key(input, 'ArrowDown', { altKey: true })
  // They were steps once: -5 over 31 became 305.
  expect(['+', '-'].map((sign) => key(input, sign).defaultPrevented)).toEqual([false, false])
  expect(value.value).toBe(6)
})

test('a minus where the number cannot be below 0 is refused, a sum is worked out', async () => {
  const { root, input, value, type } = show({ modelValue: 31, min: 0 }, 'Castors')
  await type('-5')
  expect([input.value, root.querySelector('.ui-field__error')!.textContent]).toEqual(['-5', 'At least 0.'])
  await type('12+6')
  expect(value.value).toBe(18)
})

test('its own unit may stand behind the number', async () => {
  for (const [unit, text, number] of [['pcs', '24 pcs', 24], ['%', '3%', 3], ['h', '2 H ', 2], ['kg', '7', 7]] as const) {
    const { type, value } = show({ unit })
    await type(text)
    expect([text, value.value]).toEqual([text, number])
  }
  const { type, value } = show({ unit: 'pcs' })
  await type('24 kg')
  expect(value.value).toBeNull()
})

test('a press and a step select the number, so the next digit replaces it', async () => {
  const { input } = show({ modelValue: 31 })
  const selected = (): string => input.value.slice(input.selectionStart!, input.selectionEnd!)
  const press = (): MouseEvent => {
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    input.dispatchEvent(event)
    return event
  }
  // The browser may not set its cursor: Safari does it after the click, and joins 20 and 31 to 2031.
  expect(press().defaultPrevented).toBe(true)
  await settle(1)
  expect([document.activeElement === input, selected()]).toEqual([true, '31'])
  input.setSelectionRange(2, 2)
  key(input, 'ArrowUp')
  await settle(1)
  expect(selected()).toBe('32')
  expect(press().defaultPrevented).toBe(false)
})

test('Enter takes the number before the form is sent; a wheel does nothing', async () => {
  const { input, type, value } = show({ pack: 10 })
  await type('14', false)
  // What the page adds up is right before Enter sends it, though 14 still stands there.
  expect([value.value, input.value]).toEqual([20, '14'])
  key(input, 'Enter')
  expect(value.value).toBe(20)
  input.dispatchEvent(new Event('wheel', { bubbles: true }))
  expect([value.value, input.type]).toEqual([20, 'text'])
})

test('Ctrl or Cmd with Enter takes it, too: a text that is no number does not leave the one from before', async () => {
  for (const held of [{ ctrlKey: true }, { metaKey: true }]) {
    const { input, type, value } = show({ modelValue: 60 })
    await type('forty', false)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...held }))
    expect(value.value).toBeNull()
  }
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
