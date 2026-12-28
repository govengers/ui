// TokenField mounted (D69): what becomes a token and how, the keys on the tokens, a pasted list, and
// that nothing typed is lost without a word. The rows are tested with OptionList.
import { afterEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { key, mount, unmountAll } from '../../scripts/test/mount'
import Field from '../Field/Field.vue'
import type { ListOption } from '../listbox'
import TokenField from './TokenField.vue'

const people: ListOption[] = [
  { value: 'ada', label: 'Adaeze Obi' }, { value: 'bo', label: 'Bo Li' }, { value: 'dor', label: 'Dorothea Lindqvist-Haas' },
  { value: 'gre', label: 'Greta Ruiz-Ortega' }, { value: 'ina', label: 'Ina Weißgerber' }, { value: 'off', label: 'Olaf Berg', disabled: true },
]

afterEach(unmountAll)

async function flush(): Promise<void> {
  for (let round = 0; round < 8; round++) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 2))
}

function setup(initial: Record<string, unknown> = {}) {
  const props = reactive<Record<string, unknown>>({ modelValue: [], name: 'to', options: people, ...initial })
  const emitted: unknown[] = []
  const partly: unknown[] = []
  const { root } = mount(defineComponent(() => () => h('form', [
    h(Field, { label: 'Send to' }, () => h(TokenField as Component, {
      ...props,
      'onUpdate:modelValue': (value: unknown) => { emitted.push(value); props['modelValue'] = value },
      'onUpdate:partly': (value: unknown) => { partly.push(value); props['partly'] = value },
    })),
    h('button', { type: 'button', id: 'after' }, 'After'),
  ])))
  const input = root.querySelector<HTMLInputElement>('input[name="to"]')!
  return {
    root, input, props, emitted, partly,
    type: async (text: string) => { input.focus(); input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); await flush() },
    press: async (name: string, on: Element = document.activeElement!) => { const event = key(on, name); await flush(); return event },
    paste: async (text: string) => {
      input.focus()
      input.dispatchEvent(Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: () => text } }))
      await flush()
    },
    leave: async () => { root.querySelector<HTMLElement>('#after')!.focus(); await flush() },
    tokens: () => [...root.querySelectorAll('.ui-token-field__token')].map((token) => token.textContent?.trim()),
    marked: () => document.activeElement?.getAttribute('aria-label'),
    remove: async (name: string) => { root.querySelector<HTMLElement>(`button[aria-label="Remove ${name}"]`)!.click(); await flush() },
  }
}

describe('taking', () => {
  test('Enter and a comma take the first match, and the text is free for the next', async () => {
    const { type, press, input, tokens, emitted } = setup()
    await type('bo')
    await press('Enter')
    expect(input.value).toBe('')
    await type('greta')
    expect((await press(',')).defaultPrevented).toBe(true)
    expect(tokens()).toEqual(['Bo Li', 'Greta Ruiz-Ortega'])
    expect(emitted.at(-1)).toEqual(['bo', 'gre'])
  })

  test('Tab takes and moves on', async () => {
    const { type, press, tokens } = setup()
    await type('ina')
    expect((await press('Tab')).defaultPrevented).toBe(false)
    expect(tokens()).toEqual(['Ina Weißgerber'])
  })

  test('a comma that belongs to a name is a letter', async () => {
    const { type, press, tokens } = setup({ options: [{ value: 1, label: 'Lindqvist, Dorothea' }, { value: 2, label: 'Lindqvist & Sons' }] })
    await type('Lindqvist')
    expect((await press(',')).defaultPrevented).toBe(false)
    expect(tokens()).toEqual([])
  })

  test('typed again it is not taken away: its token flashes', async () => {
    const { type, press, emitted, root } = setup({ modelValue: ['bo'] })
    await type('bo li')
    await press('Enter')
    expect(emitted).toEqual([])
    expect(root.querySelector('.ui-changed')?.textContent).toContain('Bo Li')
  })

  test('with nothing left to take Enter closes the list, and the next one sends', async () => {
    const { type, press, input } = setup()
    await type('bo')
    await press('Enter')
    expect((await press('Enter')).defaultPrevented).toBe(true)
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect((await press('Enter')).defaultPrevented).toBe(false)
  })

  test('a new word is made, and keeps its label though no list holds it', async () => {
    const { type, press, tokens, emitted } = setup({ options: undefined, create: async (text: string) => ({ value: text.toLowerCase(), label: text }) })
    await type('Gutter')
    await press('Enter')
    expect(emitted).toEqual([['gutter']])
    expect(tokens()).toEqual(['Gutter'])
  })
})

describe('taking away', () => {
  test('Backspace marks the last one first, and only then takes it', async () => {
    const { input, press, emitted, marked } = setup({ modelValue: ['ada', 'bo'] })
    input.focus()
    await press('Backspace')
    expect(emitted).toEqual([])
    expect(marked()).toBe('Remove Bo Li')
    await press('Backspace')
    expect(emitted).toEqual([['ada']])
    expect(marked()).toBe('Remove Adaeze Obi')
    await press('Backspace')
    expect(document.activeElement === input).toBe(true)
  })

  test('the arrows go from token to token and back into the text', async () => {
    const { input, press, marked } = setup({ modelValue: ['ada', 'bo'] })
    input.focus()
    await press('ArrowLeft')
    await press('ArrowLeft')
    expect(marked()).toBe('Remove Adaeze Obi')
    await press('ArrowRight')
    await press('ArrowRight')
    expect(document.activeElement === input).toBe(true)
  })

  test('in a text Backspace is the text\'s', async () => {
    const { type, press, input } = setup({ modelValue: ['ada'] })
    await type('b')
    input.setSelectionRange(1, 1)
    expect((await press('Backspace')).defaultPrevented).toBe(false)
  })

  test('its X takes it away, and that is said', async () => {
    const { remove, emitted, root } = setup({ modelValue: ['ada', 'bo'] })
    await remove('Adaeze Obi')
    expect(emitted).toEqual([['bo']])
    expect([...root.querySelectorAll('[role="status"]')].map((status) => status.textContent).join()).toContain('Adaeze Obi')
  })

  test('to read only there is no X, and no key takes one', async () => {
    const { root, input, press, emitted } = setup({ modelValue: ['ada'], readonly: true })
    expect(root.querySelector('.ui-token-field__remove')).toBeNull()
    input.focus()
    await press('Backspace')
    expect(emitted).toEqual([])
  })
})

describe('a pasted list', () => {
  test('becomes tokens, once each, without case and accents; what nobody knows stays to be put right', async () => {
    const { paste, tokens, input } = setup({ modelValue: ['bo'] })
    await paste('Bo Li; ina weissgerber\nNobody Known, Greta Ruiz-Ortega\tina Weißgerber, Olaf Berg')
    expect(tokens()).toEqual(['Bo Li', 'Ina Weißgerber', 'Greta Ruiz-Ortega'])
    expect(input.value).toBe('Nobody Known, Olaf Berg')
  })

  test('one word is ordinary text', async () => {
    const { paste, tokens } = setup()
    await paste('Bo Li')
    expect(tokens()).toEqual([])
  })
})

describe('leaving', () => {
  test('a text that names one option takes it', async () => {
    const { type, leave, tokens } = setup()
    await type('bo li')
    await leave()
    expect(tokens()).toEqual(['Bo Li'])
  })

  test('any other stays, and the field says that it is not in the value', async () => {
    const { type, leave, tokens, input, root } = setup()
    await type('gret')
    await leave()
    expect(tokens()).toEqual([])
    expect(input.value).toBe('gret')
    expect(input.validity.customError).toBe(true)
    expect(input.validationMessage).toContain('gret')
    await type('')
    expect(input.validity.customError).toBe(false)
    expect(root.querySelector('input[aria-invalid="true"]')).toBeNull()
  })

  test('required is met by a token, not by a text', async () => {
    const { input, type, press } = setup({ required: true })
    expect(input.validity.valueMissing).toBe(true)
    await type('bo')
    await press('Enter')
    expect(input.required).toBe(false)
    expect(input.validity.valid).toBe(true)
  })
})

describe('several records at once', () => {
  test('a value some have is set for all with a press on its words, or taken away from all', async () => {
    const { root, emitted, partly, remove, tokens } = setup({ modelValue: ['ada'], partly: ['bo', 'gre'] })
    expect(tokens()).toEqual(['Adaeze Obi', 'Bo Li', 'Greta Ruiz-Ortega'])
    root.querySelector<HTMLElement>('.ui-token-field__all')!.click()
    await flush()
    expect(emitted).toEqual([['ada', 'bo']])
    expect(partly).toEqual([['gre']])
    await remove('Greta Ruiz-Ortega')
    expect(partly.at(-1)).toEqual([])
    expect(emitted).toHaveLength(1)
  })
})
