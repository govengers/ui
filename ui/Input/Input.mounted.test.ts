// Input, mounted: what it passes on, clearing, revealing, and a press anywhere in the box.
import { describe, expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Field from '../Field/Field.vue'
import Input from './Input.vue'

function show(props: Record<string, unknown>, slots: Record<string, () => unknown> = {}, label?: string) {
  const value = ref((props['modelValue'] as string | undefined) ?? '')
  const input = (): unknown => h(Input as Component, { name: 'it', ...props, modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next) }, slots)
  const { root } = mount(defineComponent(() => () => h('form', [label ? h(Field as Component, { label }, { default: input }) : (input() as never)])))
  return { root, value, input: root.querySelector('input')!, button: () => root.querySelector<HTMLButtonElement>('button') }
}

describe('alone and in a Field', () => {
  test('keeps the id, the description and the required of the page without a Field', () => {
    const { input } = show({ id: 'vat', 'aria-describedby': 'vat-help', required: '', 'data-action': 'setVat' })
    expect([input.id, input.getAttribute('aria-describedby'), input.required, input.dataset['action']]).toEqual(['vat', 'vat-help', true, 'setVat'])
  })
  test('in a Field takes its id; the unit beside the text belongs to it, a button there does not', async () => {
    const { root, input } = show({ class: 'wide' }, { suffix: () => 'kg', prefix: () => h('button', 'Weigh') }, 'Weight')
    await settle(1)
    expect(input.labels![0]!.textContent).toBe('Weight')
    expect(input.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent)).toEqual(['kg'])
    expect(root.querySelector('.ui-input')!.classList.contains('wide')).toBe(true)
    expect(input.classList.contains('wide')).toBe(false)
  })
})

describe('clearing', () => {
  test('a search has an X while there is text; it empties and keeps the focus', async () => {
    const { input, button, value } = show({ type: 'search', modelValue: 'holz' })
    expect(button()!.getAttribute('aria-label')).toBe('Clear search')
    button()!.click()
    for (let round = 0; round < 50 && button(); round++) await new Promise((done) => setTimeout(done, 20)) // It fades out.
    expect([value.value, document.activeElement === input, button() === null]).toEqual(['', true, true])
  })
  test('any other says what it clears, and has none when it cannot be changed', () => {
    expect(show({ modelValue: 'Offer', clearable: true }, {}, 'Subject').button()!.getAttribute('aria-label')).toBe('Clear Subject')
    expect(show({ modelValue: 'Offer', clearable: true, readonly: true }).button() === null).toBe(true)
    expect(show({ modelValue: 'holz', type: 'search', disabled: true }).button() === null).toBe(true)
  })
})

describe('a password', () => {
  test('shows and hides, says what a press does, and goes hidden with the form', async () => {
    const { root, input, button } = show({ type: 'password', modelValue: 'Kiefer-Hobel-72' })
    const state = () => [input.type, button()!.getAttribute('aria-label'), button()!.hasAttribute('aria-pressed')]
    expect(state()).toEqual(['password', 'Show password', false])
    button()!.click()
    await settle(1)
    expect(state()).toEqual(['text', 'Hide password', false])
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await settle(1)
    expect(input.type).toBe('password')
  })
  test('says that Caps Lock is on, until the field is left', async () => {
    const { root, input } = show({ type: 'password' }, {}, 'Password')
    const note = (): string | undefined => root.querySelector('.ui-field__note')?.textContent
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', bubbles: true, modifierCapsLock: true }))
    await settle(1)
    expect(note()).toBe('Caps Lock is on.')
    input.dispatchEvent(new FocusEvent('blur'))
    await settle(1)
    expect(note()).toBeUndefined()
    const plain = show({}, {}, 'Name')
    plain.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', bubbles: true, modifierCapsLock: true }))
    await settle(1)
    expect(plain.root.querySelector('.ui-field__note')).toBeNull()
  })
  test('three spaces are three characters, hidden and shown', async () => {
    const { input, button } = show({ type: 'password', required: true, modelValue: '   ' }, {}, 'Password')
    await settle(1)
    expect(input.validity.valid).toBe(true)
    button()!.click()
    await settle(1)
    expect([input.type, input.validity.valid]).toEqual(['text', true])
  })
  test('of a disabled field stays hidden', () => {
    expect(show({ type: 'password', disabled: true }).button()!.disabled).toBe(true)
  })
})

test('a press on the unit or the icon means the field, a press on a button in it does not', async () => {
  const { root, input, button } = show({ type: 'search', modelValue: 'holz' }, { suffix: () => 'kg' })
  root.querySelector('.ui-input__affix:last-child')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  await settle(1)
  expect(document.activeElement === input).toBe(true)
  input.blur()
  button()!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  await settle(1)
  expect(document.activeElement === input).toBe(false)
})

test('says that it is looking something up', async () => {
  const { root } = show({ type: 'search', loading: true })
  await settle(1)
  expect(root.querySelector('.ui-input__busy svg')!.getAttribute('aria-label')).toBe('Loading')
})
