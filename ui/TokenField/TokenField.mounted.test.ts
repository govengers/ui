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
    tokens: () => [...root.querySelectorAll('.ui-field-token:not(.ui-token-leave-active)')].map((token) => token.textContent?.trim()),
    /** The tokens that are no value yet. */
    coming: () => [...root.querySelectorAll('.ui-field-token[data-coming]:not(.ui-token-leave-active)')].map((token) => token.textContent?.trim()),
    rows: () => [...root.querySelectorAll('[role="option"]')].map((row) => row.getAttribute('data-value')),
    marked: () => document.activeElement?.getAttribute('aria-label'),
    remove: async (name: string) => { root.querySelector<HTMLElement>(`button[aria-label="Remove ${name}"]`)!.click(); await flush() },
  }
}

test('a person in a token has one letter, for two do not fit into a circle that small', () => {
  const { root } = setup({ options: [{ value: 'bo', label: 'Bo Li', avatar: true }], modelValue: ['bo'] })
  expect(root.querySelector('.ui-field-token .ui-avatar')?.textContent).toBe('B')
})

describe('taking', () => {
  test('Enter and a comma take the first match, and the text is free for the next', async () => {
    const { type, press, input, tokens, emitted } = setup()
    await type('bo')
    await press('Enter')
    expect(input.value).toBe('')
    // Heard from the text, not from the key: the keyboard of a phone names none.
    await type('greta')
    await type('greta,')
    expect(input.value).toBe('')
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
    const { type, input, tokens } = setup({ options: [{ value: 1, label: 'Lindqvist, Dorothea' }, { value: 2, label: 'Lindqvist & Sons' }] })
    await type('Lindqvist')
    await type('Lindqvist,')
    expect([input.value, tokens()]).toEqual(['Lindqvist,', []])
  })

  test('spaces alone are nothing typed: required is not met by them', async () => {
    const { input, type } = setup({ required: true })
    await type('  ')
    expect([input.value, input.validity.valueMissing]).toEqual(['', true])
  })

  test('typed again it is not taken away: its token flashes', async () => {
    const { type, press, emitted, root } = setup({ modelValue: ['bo'] })
    await type('bo li')
    await press('Enter')
    expect(emitted).toEqual([])
    expect(root.querySelector('.ui-changed')?.textContent).toContain('Bo Li')
  })

  test('a free word typed again does the same, though it stands in no list: by Enter and by a comma', async () => {
    const { type, press, input, emitted, root } = setup({ options: undefined, modelValue: ['gutter', 'pane'], create: (text: string) => ({ value: text, label: text }) })
    const flashing = () => root.querySelector('.ui-changed')?.textContent?.trim()
    await type('Gutter')
    await press('Enter')
    expect([flashing(), input.value]).toEqual(['gutter', ''])
    await type('pane')
    await type('pane,')
    expect([flashing(), input.value, emitted]).toEqual(['pane', '', []])
  })

  test('a press on the row with the tick takes it away, also while something is typed', async () => {
    const { type, emitted, root } = setup({ modelValue: ['bo', 'gre'] })
    await type('bo li')
    root.querySelector<HTMLElement>('[role="option"][data-value="bo"]')!.click()
    await flush()
    expect(emitted).toEqual([['gre']])
  })

  test('Enter on a text that names nobody keeps it, and the field is not in order', async () => {
    const { type, press, leave, input } = setup()
    await type('Peter')
    expect((await press('Enter')).defaultPrevented).toBe(true)
    expect(input.value).toBe('Peter')
    await leave()
    expect([input.value, input.validity.customError]).toEqual(['Peter', true])
  })

  test('with nothing left to take Enter closes the list, and the next one sends', async () => {
    const { type, press, input } = setup()
    await type('bo')
    await press('Enter')
    expect((await press('Enter')).defaultPrevented).toBe(true)
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect((await press('Enter')).defaultPrevented).toBe(false)
  })

  test('free words have no list: the panel is there for the word that is typed, and gone behind it', async () => {
    const { root, type, press, tokens } = setup({ options: undefined, create: (text: string) => ({ value: text, label: text }) })
    await type('pane')
    expect(root.textContent).toContain('Add “pane”')
    await press('Enter')
    expect(tokens()).toEqual(['pane'])
    expect(root.textContent).not.toContain('Nothing here yet')
    await type('ramp')
    await press('Enter')
    expect(tokens()).toEqual(['pane', 'ramp'])
  })

  test('a new word is made, and keeps its label though no list holds it', async () => {
    const { type, press, tokens, emitted } = setup({ options: undefined, create: async (text: string) => ({ value: text.toLowerCase(), label: text }) })
    await type('Gutter')
    await press('Enter')
    expect(emitted).toEqual([['gutter']])
    expect(tokens()).toEqual(['Gutter'])
  })
})

describe('faster than the server', () => {
  /** Makes or finds what the test answers. */
  function server() {
    const asked: { text: string; answer: (option: ListOption | undefined) => void; refuse: (reason: unknown) => void }[] = []
    const ask = (text: string) => new Promise<ListOption | undefined>((answer, refuse) => { asked.push({ text, answer, refuse }) })
    return { asked, create: ask, search: async (text: string) => ({ options: [await ask(text)].filter((option) => option !== undefined) }) }
  }

  test('a new word is a token at once, and what is typed meanwhile is not touched', async () => {
    const { asked, create } = server()
    const { type, press, input, tokens, coming, emitted } = setup({ options: undefined, create })
    await type('Stool')
    await press('Enter')
    expect([tokens(), coming(), input.value, emitted]).toEqual([['Stool'], ['Stool'], '', []])
    await type('Lam')
    asked[0]!.answer({ value: 7, label: 'Stool' })
    await flush()
    expect([tokens(), coming(), input.value, emitted]).toEqual([['Stool'], [], 'Lam', [[7]]])
  })

  test('the changes of the form are discarded: what was on its way is not added to what stands there now', async () => {
    const { asked, search } = server()
    const { root, props, paste, coming, emitted } = setup({ options: undefined, search })
    await paste('Bo Li, Ina')
    expect(coming()).toEqual(['Bo Li', 'Ina'])
    root.querySelector('form')!.dispatchEvent(new Event('reset', { bubbles: true }))
    props['modelValue'] = ['gre']
    await flush()
    asked.forEach(({ answer }) => answer(people[1]))
    await flush()
    expect([coming(), emitted, props['modelValue']]).toEqual([[], [], ['gre']])
  })

  test('another record is shown: the same', async () => {
    const { asked, create } = server()
    const { props, type, press, coming, emitted } = setup({ modelValue: ['bo'], create })
    await type('Stool')
    await press('Enter')
    props['modelValue'] = ['gre']
    await flush()
    asked[0]!.answer({ value: 'stool', label: 'Stool' })
    await flush()
    expect([coming(), emitted]).toEqual([[], []])
  })

  test('typed twice it is made once', async () => {
    const { asked, create } = server()
    const { type, press, coming } = setup({ options: undefined, create })
    for (const word of ['Stool', 'stool']) {
      await type(word)
      await press('Enter')
    }
    expect([asked.length, coming()]).toEqual([1, ['Stool']])
  })

  test('refused, it goes back into the text, before what is typed there, and the list says why', async () => {
    const { asked, create } = server()
    const { root, type, press, input, tokens, coming } = setup({ options: undefined, create })
    await type('Stool')
    await press('Enter')
    await type('Lamp')
    asked[0]!.refuse(Object.assign(new Error('Stool is not allowed.'), { status: 422 }))
    await flush()
    expect([tokens(), input.value, root.querySelector('.ui-option-list__failed')?.textContent]).toEqual([[], 'Stool, Lamp', 'Stool is not allowed.'])
    // Two words again, not one of that name.
    await press('Enter')
    expect([asked.length, coming(), input.value]).toEqual([3, ['Stool', 'Lamp'], ''])
  })

  test('left meanwhile, a form is not sent before it is there, and a refusal is said in the field', async () => {
    const { asked, create } = server()
    const { root, type, press, leave, input } = setup({ options: undefined, create })
    await type('Stool')
    await press('Enter')
    await leave()
    expect(root.querySelector('.ui-field__error')).toBeNull()
    expect(input.validationMessage).toBe('“Stool” is still on its way. Try again in a moment.')
    asked[0]!.refuse(Object.assign(new Error('Stool is not allowed.'), { status: 422 }))
    await flush()
    await flush()
    expect([input.value, root.querySelector('.ui-field__error')?.textContent]).toEqual(['Stool', 'Stool is not allowed.'])
  })

  test('Enter and Tab before the answer take the first of it', async () => {
    const { asked, search } = server()
    const { type, press, emitted, input } = setup({ options: undefined, search })
    await type('gre')
    await press('Enter')
    asked.at(-1)!.answer({ value: 'gre', label: 'Greta Ruiz-Ortega' })
    await flush()
    await type('bo')
    expect((await press('Tab')).defaultPrevented).toBe(false)
    asked.at(-1)!.answer({ value: 'bo', label: 'Bo Li' })
    await flush()
    expect([emitted.at(-1), input.value, input.validity.valid]).toEqual([['gre', 'bo'], '', true])
  })

  test('a comma before the answer does what it does after it, also when it turns out to belong to a name', async () => {
    const { asked, search } = server()
    const { type, emitted, input, coming } = setup({ options: undefined, search })
    await type('gre')
    await type('gre,')
    expect([input.value, coming()]).toEqual(['', ['gre']])
    asked.at(-1)!.answer({ value: 'gre', label: 'Greta Ruiz-Ortega' })
    await flush()
    expect(emitted).toEqual([['gre']])
    await type('Lindqvist')
    await type('Lindqvist,')
    await type('Doro')
    asked.filter(({ text }) => text === 'Lindqvist').at(-1)!.answer({ value: 7, label: 'Lindqvist, Dorothea' })
    await flush()
    expect([emitted.length, input.value]).toEqual([1, 'Lindqvist, Doro'])
  })

  test('it is the same person, however fast the key was: the first row as it is drawn, and nobody else for one who cannot be chosen', async () => {
    const found = [{ value: 1, label: 'Bo Tan', group: 'Board' }, { value: 2, label: 'Bo Li', disabled: true }, { value: 3, label: 'Bo Li Consulting' }]
    const taken: unknown[] = []
    for (const [word, early] of [['Bo', true], ['Bo', false], ['Bo Li', true], ['Bo Li', false]] as const) {
      const answers: (() => void)[] = []
      const { type, press, emitted, leave } = setup({ options: undefined, search: () => new Promise((answer) => { answers.push(() => answer({ options: found, total: 3 })) }) })
      const answer = async () => { answers.forEach((each) => each()); await flush() }
      await type(word)
      if (early) await press('Enter')
      else await new Promise((resolve) => setTimeout(resolve, 200))
      await answer()
      if (!early) await press('Enter')
      await leave()
      taken.push(emitted)
      unmountAll()
    }
    expect(taken).toEqual([[[3]], [[3]], [], []])
  })

  test('a new record does not wait for what the one before had begun', async () => {
    const { asked, create } = server()
    const { root, type, press, emitted, coming } = setup({ options: undefined, create })
    await type('Roof')
    await press('Enter')
    root.querySelector('form')!.dispatchEvent(new Event('reset', { bubbles: true }))
    await flush()
    await type('Lift')
    await press('Enter')
    asked[1]!.answer({ value: 2, label: 'Lift' })
    await flush()
    expect([coming(), emitted]).toEqual([[], [[2]]])
  })

  test('the next word does not wait for the answer to the one before', async () => {
    const { asked, search } = server()
    const { type, press, emitted, input, coming } = setup({ options: undefined, search })
    await type('gre')
    await press('Enter')
    expect([input.value, coming()]).toEqual(['', ['gre']])
    await type('bo')
    await press('Enter')
    const answer = (text: string, option: ListOption) => asked.filter((each) => each.text === text).forEach((each) => each.answer(option))
    // The second one is faster: they stand in the order they were typed.
    answer('bo', people[1]!)
    await flush()
    expect(emitted).toEqual([])
    answer('gre', people[3]!)
    await flush()
    expect([emitted.at(-1), coming()]).toEqual([['gre', 'bo'], []])
  })

  test('one of the list behind a new one that the server still makes waits for it: they stand in the order they were typed', async () => {
    let made!: () => void
    const create = (text: string) => new Promise<ListOption>((done) => { made = () => done({ value: text.toLowerCase(), label: text }) })
    const { type, tokens, coming, emitted } = setup({ create })
    await type('Stool,')
    await type('Bo Li')
    await type('Bo Li,')
    expect([tokens(), coming(), emitted]).toEqual([['Stool', 'Bo Li'], ['Stool', 'Bo Li'], []])
    // Typed once more while it waits, it is still one.
    await type('Bo Li')
    await type('Bo Li,')
    made()
    await flush()
    expect([tokens(), coming(), emitted.at(-1)]).toEqual([['Stool', 'Bo Li'], [], ['stool', 'bo']])
  })

  test('two that are there in the same moment are both there', async () => {
    const { asked, create } = server()
    const { type, press, emitted } = setup({ options: undefined, create })
    for (const word of ['Stool', 'Lamp']) {
      await type(word)
      await press('Enter')
    }
    asked[1]!.answer({ value: 2, label: 'Lamp' })
    asked[0]!.answer({ value: 1, label: 'Stool' })
    await flush()
    expect(emitted.at(-1)).toEqual([1, 2])
  })

  test('a pasted list stands there while it is looked up', async () => {
    const { asked, search } = server()
    const { paste, tokens, coming, input } = setup({ options: undefined, search })
    await paste('Bo Li, Nobody')
    expect(coming()).toEqual(['Bo Li', 'Nobody'])
    asked.find(({ text }) => text === 'Bo Li')!.answer({ value: 'bo', label: 'Bo Li' })
    asked.find(({ text }) => text === 'Nobody')!.answer(undefined)
    await flush()
    expect([tokens(), input.value]).toEqual([['Bo Li'], 'Nobody'])
  })

  test('on a phone the sheet covers the tokens: it turns below the chosen ones, and stays there', async () => {
    const before = globalThis.matchMedia
    globalThis.matchMedia = (() => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined })) as never
    try {
      const { asked, create } = server()
      const tags = ['Budget', 'Contract', 'Heating', 'House rules', 'Minutes', 'Offer', 'Roof', 'Yard'].map((label) => ({ value: label, label }))
      const { root, input, press, emitted } = setup({ options: tags, modelValue: ['Roof'], create })
      const first = () => [...root.querySelectorAll('[role="option"]')].slice(0, 3).map((row) => `${row.textContent?.trim()} ${row.getAttribute('aria-busy') ?? row.getAttribute('aria-checked')}`)
      input.click()
      await flush()
      const field = root.querySelector<HTMLInputElement>('.ui-option-list__field')!
      field.value = 'Stairs'
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await flush()
      await press('Enter', field)
      expect([field.value, first()]).toEqual(['', ['Roof true', 'Stairs true', 'Budget false']])
      expect(root.querySelectorAll('[role="option"][aria-busy]')).toHaveLength(1)
      asked[0]!.answer({ value: 'Stairs', label: 'Stairs' })
      await flush()
      expect(emitted).toEqual([['Roof', 'Stairs']])
      expect(first()).toEqual(['Roof true', 'Stairs true', 'Budget false'])
      expect(root.querySelectorAll('[role="option"][aria-busy]')).toHaveLength(0)
    } finally {
      globalThis.matchMedia = before
    }
  })
})

describe('the list', () => {
  const towns = ['Bern', 'Bonn', 'Celle', 'Emden', 'Fulda', 'Gera', 'Hagen', 'Jena', 'Kiel'].map((label) => ({ value: label.toLowerCase(), label }))

  test('keeps its order: the chosen ones stand above it already. The arrow starts at one that can be added', async () => {
    const { root, input, press, rows } = setup({ options: towns, modelValue: ['kiel', 'bern'] })
    input.focus()
    await press('ArrowDown')
    expect(rows()).toEqual(towns.map(({ value }) => value))
    expect(root.querySelector('[data-active]')?.getAttribute('data-value')).toBe('bonn')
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

  test('on a token no row is meant any more, and Escape closes the list and goes back into the text', async () => {
    const { input, press, marked } = setup({ modelValue: ['ada', 'bo'] })
    input.focus()
    await press('ArrowDown')
    expect(input.getAttribute('aria-activedescendant')).not.toBeNull()
    await press('Backspace')
    expect([marked(), input.getAttribute('aria-activedescendant')]).toEqual(['Remove Bo Li', null])
    expect((await press('Escape')).defaultPrevented).toBe(true)
    expect([document.activeElement === input, input.getAttribute('aria-expanded')]).toEqual([true, 'false'])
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
    expect(root.querySelector('.ui-field-token__remove')).toBeNull()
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
    expect(input.validationMessage).toBe('Nothing is chosen for “gret”. Choose from the list, or empty the field.')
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
    root.querySelector<HTMLElement>('.ui-field-token__all')!.click()
    await flush()
    expect(emitted).toEqual([['ada', 'bo']])
    expect(partly).toEqual([['gre']])
    await remove('Greta Ruiz-Ortega')
    expect(partly.at(-1)).toEqual([])
    expect(emitted).toHaveLength(1)
  })

  test('without a mouse: the arrows stop at its words, Enter gives it to all, and the focus stays with it', async () => {
    const { input, press, marked, emitted } = setup({ modelValue: ['ada'], partly: ['bo'] })
    input.focus()
    await press('ArrowLeft')
    await press('ArrowLeft')
    expect(marked()).toContain('Bo Li, ')
    ;(document.activeElement as HTMLElement).click()
    await flush()
    expect([emitted, marked()]).toEqual([[['ada', 'bo']], 'Remove Bo Li'])
  })
})

describe('two of the same name', () => {
  const twins = [...people, { value: 'bo2', label: 'Bo Li', hint: 'House 9' }]
  test('a pasted name that two people have is nobody yet: it goes back into the text, and nobody new is made', async () => {
    const made: string[] = []
    const { paste, input, emitted } = setup({ options: twins, create: (text: string) => { made.push(text); return { value: text, label: text } } })
    await paste('Bo Li, Greta Ruiz-Ortega')
    expect([emitted, input.value, made]).toEqual([[['gre']], 'Bo Li', []])
  })

  test('one of them is there already: the name still does not say who is meant', async () => {
    const { paste, leave, input, emitted } = setup({ options: twins, modelValue: ['bo'] })
    await paste('Bo Li, Greta Ruiz-Ortega')
    await leave()
    expect([emitted, input.value, input.validity.customError]).toEqual([[['bo', 'gre']], 'Bo Li', true])
  })

  test('both there: each token and what is read says which one it is', () => {
    const { root, input } = setup({ options: twins.map((each) => (each.value === 'bo' ? { ...each, hint: 'House 4' } : each)), modelValue: ['bo', 'bo2', 'gre'] })
    expect([...root.querySelectorAll('.ui-field-token__remove')].map((button) => button.getAttribute('aria-label'))).toEqual(['Remove Bo Li, House 4', 'Remove Bo Li, House 9', 'Remove Greta Ruiz-Ortega'])
    expect(root.querySelector(`#${CSS.escape(input.getAttribute('aria-describedby')!.split(' ')[0]!)}`)?.textContent).toBe('Chosen: Bo Li, House 4, Bo Li, House 9, Greta Ruiz-Ortega')
  })

  test('one that cannot be chosen is not made a second time', async () => {
    const made: string[] = []
    const { paste, input, emitted } = setup({ create: (text: string) => { made.push(text); return { value: text, label: text } } })
    await paste('Olaf Berg, Bo Li')
    expect([emitted, input.value, made]).toEqual([[['bo']], 'Olaf Berg', []])
  })

  test('nor is one an answer of the server names that is not whole', async () => {
    const { paste, input, emitted } = setup({ options: undefined, search: async (text: string) => ({ options: people.filter(({ label }) => label === text), total: text === 'Bo Li' ? 3 : 1 }) })
    await paste('Bo Li, Adaeze Obi')
    expect([emitted, input.value]).toEqual([[['ada']], 'Bo Li'])
  })
})

test('for assistive technology: what all of them have and what some have', () => {
  const { root, input } = setup({ modelValue: ['bo'], partly: ['gre', 'ina'] })
  const said = input.getAttribute('aria-describedby')!.split(' ').map((id) => root.querySelector(`#${CSS.escape(id)}`)?.textContent)
  expect(said).toContain('Chosen: Bo Li. On some of them: Greta Ruiz-Ortega, Ina Weißgerber')
})
