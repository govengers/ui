// Combobox mounted (D69, D114): what opens and closes it, what each way of leaving emits, the
// newest answer of a search, and the listbox contract. Placement and the top layer need a browser.
import { afterEach, describe, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { key, mount, unmountAll } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import Combobox from './Combobox.vue'
import type { ListOption } from '../listbox'
import { rowLimit, type OptionResult } from '../OptionList/options'
import { searchDelay } from '../OptionList/search'

const cities: ListOption[] = [
  { value: 1, label: 'Bern', disabled: true },
  { value: 2, label: 'Köln', hint: 'North' },
  { value: 3, label: 'Berlin', hint: 'East' },
  { value: 4, label: 'West Berlin' },
]

afterEach(() => jest.useRealTimers())

async function flush(): Promise<void> {
  for (let round = 0; round < 6; round++) await nextTick()
}

function setup(initial: Record<string, unknown> = {}, wrap?: (field: ReturnType<typeof h>) => ReturnType<typeof h>) {
  const props = reactive<Record<string, unknown>>({ modelValue: null, name: 'city', options: cities, ...initial })
  const emitted: unknown[] = []
  const selected: unknown[] = []
  const Page = defineComponent(() => () => {
    const field = h(Combobox as Component, {
      ...props,
      'onUpdate:modelValue': (value: unknown) => {
        emitted.push(value)
        props['modelValue'] = value
      },
      onSelect: (option: ListOption) => selected.push(option.label),
    })
    return wrap ? wrap(field) : field
  })
  const { root } = mount(Page)
  const input = root.querySelector('input[name="city"]') as HTMLInputElement
  const type = async (text: string): Promise<void> => {
    input.focus()
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
  }
  return {
    root, input, props, emitted, selected, type,
    press: async (name: string, init: KeyboardEventInit = {}) => {
      const event = key(input, name, init)
      await flush()
      return event
    },
    click: async (element: Element) => {
      // Vue drops an event that bubbles into a listener attached in the same millisecond.
      await new Promise((resolve) => setTimeout(resolve, 2))
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await flush()
    },
    leave: async () => {
      input.blur()
      await flush()
    },
    rows: () => [...root.querySelectorAll('[role="option"]')],
    labels: () => [...root.querySelectorAll('[role="option"] .ui-option-list__label')].map((label) => label.textContent),
    active: () => (input.getAttribute('aria-activedescendant') ? document.getElementById(input.getAttribute('aria-activedescendant')!)?.getAttribute('data-value') : null),
    expanded: () => input.getAttribute('aria-expanded') === 'true',
    status: () => root.querySelector('[role="status"]')?.textContent,
  }
}

/** A search whose answers the test gives, in any order. */
function server() {
  const asked: { text: string; signal: AbortSignal; answer: (result: OptionResult) => void; fail: () => void }[] = []
  const search = (text: string, signal: AbortSignal) => new Promise<OptionResult>((resolve, reject) => asked.push({ text, signal, answer: resolve, fail: () => reject(new Error('offline')) }))
  return { asked, search }
}

describe('Combobox with a list', () => {
  test('the value shows its label, a pushed value the new one, an unknown value itself', async () => {
    const { input, props } = setup({ modelValue: 2 })
    expect(input.value).toBe('Köln')
    props['modelValue'] = 3
    await flush()
    expect(input.value).toBe('Berlin')
    props['modelValue'] = 99
    await flush()
    expect(input.value).toBe('99')
    props['selected'] = { value: 99, label: 'Bonn' }
    await flush()
    expect(input.value).toBe('Bonn')
  })

  test('focus does not open it; a click does, a second click leaves it open, the chevron closes it', async () => {
    const { root, input, click, expanded } = setup()
    input.focus()
    await flush()
    expect(expanded()).toBe(false)
    expect(input.hasAttribute('aria-controls')).toBe(false)
    await click(input)
    await click(input)
    expect(expanded()).toBe(true)
    await click(root.querySelector('.ui-combobox__chevron')!)
    expect(expanded()).toBe(false)
  })

  test('the listbox owns options only, marks the value and skips disabled options', async () => {
    const { root, input, press, active, status } = setup({ modelValue: 3 })
    await press('ArrowDown')
    const list = document.getElementById(input.getAttribute('aria-controls')!)!
    // Rows, and boxes around them that say nothing.
    expect([...list.querySelectorAll('[role]')].map((child) => child.getAttribute('role')).filter((role) => role !== 'option' && role !== 'none')).toEqual([])
    expect(list.querySelectorAll('[aria-selected="true"]')).toHaveLength(1)
    expect(active()).toBe('3')
    expect(list.contains(root.querySelector('[role="status"]'))).toBe(false)
    expect(status()).toBe('4 results')
    await press('ArrowDown')
    await press('ArrowDown')
    expect(active()).toBe('2') // over the end and past Bern
  })

  test('the arrow that opens an empty field starts at its end', async () => {
    const first = setup()
    await first.press('ArrowDown')
    expect(first.active()).toBe('2')
    const last = setup()
    await last.press('ArrowUp')
    expect(last.active()).toBe('4')
  })

  test('typing filters without accents, the first match is active, Enter chooses it', async () => {
    const { input, type, labels, active, press, emitted, selected, expanded } = setup()
    await type('berl')
    expect(labels()).toEqual(['Berlin', 'West Berlin'])
    expect(active()).toBe('3')
    await type('koln')
    expect((await press('Enter')).defaultPrevented).toBe(true)
    expect([emitted, selected]).toEqual([[2], ['Köln']])
    expect(input.value).toBe('Köln')
    expect(expanded()).toBe(false)
  })

  test('Enter on a closed list is left to the form; Home and End to the caret', async () => {
    const { press } = setup()
    expect((await press('Enter')).defaultPrevented).toBe(false)
    await press('ArrowDown')
    expect((await press('Home')).defaultPrevented).toBe(false)
    expect((await press('End')).defaultPrevented).toBe(false)
    expect((await press('ArrowDown', { shiftKey: true })).defaultPrevented).toBe(false)
  })

  test('the option that is chosen already closes the list and emits nothing', async () => {
    const { press, emitted, selected, expanded } = setup({ modelValue: 2 })
    await press('ArrowDown')
    await press('Enter')
    expect([emitted, selected, expanded()]).toEqual([[], [], false])
  })

  test('the pointer over an option makes it active, over a disabled one it does not', async () => {
    const { rows, press, active } = setup()
    const over = async (index: number): Promise<void> => {
      await new Promise((resolve) => setTimeout(resolve, 2))
      rows()[index]!.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      await flush()
    }
    await press('ArrowDown')
    await over(3)
    expect(active()).toBe('4')
    await over(0)
    expect(active()).toBe('4')
  })

  test('the window losing the focus keeps the list and the typed text; disabling the field closes it', async () => {
    const { input, type, props, expanded } = setup({ modelValue: 2 })
    await type('ber')
    input.dispatchEvent(new FocusEvent('blur')) // the field is still the document's focus
    await flush()
    expect([input.value, expanded()]).toEqual(['ber', true])
    props['disabled'] = true
    await flush()
    expect([input.value, expanded()]).toEqual(['Köln', false])
  })

  test('Tab chooses after typing only, and moves on', async () => {
    const typed = setup()
    await typed.type('koln')
    expect((await typed.press('Tab')).defaultPrevented).toBe(false)
    expect(typed.emitted).toEqual([2])
    const opened = setup()
    await opened.press('ArrowDown')
    await opened.press('Tab')
    expect(opened.emitted).toEqual([])
    const emptied = setup({ modelValue: 2 })
    await emptied.type('')
    await emptied.press('Tab')
    await emptied.leave()
    expect(emptied.emitted).toEqual([null])
  })

  test('a press on an option keeps the focus, the click chooses; a disabled one does nothing', async () => {
    const { rows, click, type, emitted, expanded } = setup()
    await type('ber')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    rows()[0]!.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    await click(rows().find((row) => row.getAttribute('data-value') === '1')!)
    expect([emitted, expanded()]).toEqual([[], true])
    await click(rows().find((row) => row.getAttribute('data-value') === '4')!)
    expect([emitted, expanded()]).toEqual([[4], false])
  })

  test('leaving takes a text that names one option, and drops an emptied value', async () => {
    const { input, type, leave, emitted } = setup({ modelValue: 3 })
    await type('KOLN')
    await leave()
    expect([input.value, emitted]).toEqual(['Köln', [2]])
    await type('')
    await leave()
    expect([input.value, emitted]).toEqual(['', [2, null]])
  })

  test('any other text stays, and the field says that it is not its value; Escape takes it back', async () => {
    const { input, press, type, leave, emitted, expanded } = setup({ modelValue: 3 })
    await type('Berl')
    await leave()
    expect([input.value, emitted, expanded(), input.validationMessage]).toEqual(['Berl', [], false, 'Nothing is chosen for “Berl”. Choose from the list, or empty the field.'])
    input.focus()
    expect((await press('Escape')).defaultPrevented).toBe(true)
    expect([input.value, input.validity.valid]).toEqual(['Berlin', true])
    expect((await press('Escape')).defaultPrevented).toBe(false)
  })

  test('the X takes back what was typed, and only then the value', async () => {
    const { root, input, click, type, leave, emitted } = setup({ modelValue: 3 })
    await type('Hotl')
    await leave()
    await click(root.querySelector('.ui-combobox__button')!)
    expect([input.value, emitted, input.validity.valid]).toEqual(['Berlin', [], true])
    await click(root.querySelector('.ui-combobox__button')!)
    expect([input.value, emitted]).toEqual(['', [null]])
  })

  test('opened again it goes on with what was typed; another value from the page drops it', async () => {
    const { input, props, press, type, leave, labels } = setup({ modelValue: 2 })
    await type('Berl')
    await leave()
    input.focus()
    await press('ArrowDown')
    expect(labels()).toEqual(['Berlin', 'West Berlin'])
    await leave()
    props['modelValue'] = 4
    await flush()
    expect([input.value, input.validity.valid]).toEqual(['West Berlin', true])
  })

  test('goes when the changes of the form are discarded, also when the value was never another', async () => {
    const { root, input, type, leave } = setup({ modelValue: 3 }, (field) => h('form', [h(Field, { label: 'City' }, () => field)]))
    await type('Hotl')
    await leave()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(root.querySelector('.ui-field__error')).not.toBeNull()
    root.querySelector('form')!.dispatchEvent(new Event('reset', { bubbles: true }))
    await flush()
    expect([input.value, input.validity.valid, root.querySelector('.ui-field__error')]).toEqual(['Berlin', true, null])
  })

  test('a Field says it in its line, and takes it back', async () => {
    const { root, input, type, leave } = setup({}, (field) => h(Field, { label: 'City' }, () => field))
    await type('Hotl')
    await leave()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(root.querySelector('.ui-field__error')?.textContent).toBe('Nothing is chosen for “Hotl”. Choose from the list, or empty the field.')
    await type('koln')
    await leave()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect([input.value, root.querySelector('.ui-field__error')]).toEqual(['Köln', null])
  })

  test('the sentence about a text that was left goes with the next letter: one that is half typed is not wrong yet', async () => {
    const { type, leave, root, input } = setup({}, (field) => h(Field, { label: 'City' }, () => field))
    const later = () => new Promise((resolve) => setTimeout(resolve, 5))
    await type('Hotl')
    await leave()
    await later()
    expect(root.querySelector('.ui-field__error')).not.toBeNull()
    await type('Ham')
    await type('Hamx')
    expect([input.validity.valid, root.querySelector('.ui-field__error')]).toEqual([false, null])
    await leave()
    await later()
    expect(root.querySelector('.ui-field__error')?.textContent).toContain('“Hamx”')
  })

  test('a label two options carry is not chosen by its text, nor is a disabled option', async () => {
    const { type, leave, emitted } = setup({ options: [{ value: 1, label: 'Ada' }, { value: 2, label: 'Ada' }, { value: 3, label: 'Bob', disabled: true }] })
    await type('ada')
    await leave()
    await type('bob')
    await leave()
    expect(emitted).toEqual([])
  })

  test('keys of a composition are the input method\'s', async () => {
    const { type, press, emitted, expanded } = setup()
    await type('ko')
    for (const name of ['Enter', 'ArrowDown', 'Escape', 'Tab']) expect((await press(name, { isComposing: true })).defaultPrevented).toBe(false)
    await press('Enter', { keyCode: 229 } as KeyboardEventInit)
    expect([emitted, expanded()]).toEqual([[], true])
  })

  test('opened with a click the label is selected, so typing replaces it; a dragged selection stays', async () => {
    const { input, click, press } = setup({ modelValue: 2 })
    const range = (): (number | null)[] => [input.selectionStart, input.selectionEnd]
    input.focus()
    input.setSelectionRange(4, 4)
    await click(input)
    expect(range()).toEqual([0, 4])
    input.setSelectionRange(2, 2)
    await click(input) // open already: the caret goes where the click put it
    expect(range()).toEqual([2, 2])
    await press('Escape')
    input.setSelectionRange(1, 3)
    await click(input)
    expect(range()).toEqual([1, 3])
  })

  test('a list the page opened by itself: who clicks into the field replaces the label all the same, a second click may place the caret', async () => {
    const { input, press, click, expanded } = setup({ modelValue: 3 })
    await press('ArrowDown')
    expect([expanded(), document.activeElement === input]).toEqual([true, false])
    const down = () => input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    down()
    input.focus()
    input.setSelectionRange(6, 6)
    await click(input)
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 6])
    down()
    input.setSelectionRange(2, 2)
    await click(input)
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2])
  })

  test('a click by a script and one on the chevron focus the field, so leaving it closes the list', async () => {
    for (const part of ['input', '.ui-combobox__chevron']) {
      const { root, input, click, leave, expanded } = setup()
      await click(root.querySelector(part)!)
      expect([expanded(), document.activeElement === input]).toEqual([true, true])
      await leave()
      expect(expanded()).toBe(false)
    }
  })

  test('a readonly field and one in a disabled fieldset do not open', async () => {
    const readonly = setup({ modelValue: 2, readonly: '' })
    await readonly.click(readonly.input)
    expect(readonly.expanded()).toBe(false)
    await readonly.press('ArrowDown')
    expect(readonly.expanded()).toBe(false)
    expect([readonly.input.readOnly, readonly.root.querySelector('button') === null]).toEqual([true, true])
    const fieldset = setup({ modelValue: 2 }, (field) => h('fieldset', { disabled: true }, [field]))
    await fieldset.click(fieldset.root.querySelector('.ui-combobox__chevron')!)
    expect(fieldset.expanded()).toBe(false)
  })

  test('the pointer to the active option changes when another option becomes the first', async () => {
    const { input, type, active } = setup({ options: [...cities, { value: 'a b', label: 'Aachen' }] })
    await type('berl')
    const first = input.getAttribute('aria-activedescendant')
    await type('koln')
    expect([active(), input.getAttribute('aria-activedescendant') === first]).toEqual(['2', false])
    await type('aach')
    expect(input.getAttribute('aria-activedescendant')).not.toMatch(/\s/) // one id, not two
    expect(active()).toBe('a b')
  })

  test('the list is no tab stop: a browser makes a scrolling box one, and Tab would end in the closed panel', async () => {
    const { root, press } = setup()
    await press('ArrowDown')
    expect(root.querySelector('[role="listbox"]')?.getAttribute('tabindex')).toBe('-1')
  })

  test('the panel is as wide as the field before its height is read', async () => {
    const widths: string[] = []
    const { root, press } = setup()
    const field = root.querySelector('.ui-combobox') as HTMLElement
    Object.defineProperty(field, 'offsetWidth', { value: 576 })
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.classList.contains('ui-option-panel')) widths.push(this.style.minWidth)
        return 0
      },
    })
    try {
      await press('ArrowDown')
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', original)
    }
    expect(widths[0]).toBe('576px')
  })

  test('a long list shows its first rows and says so', async () => {
    const { press, rows, root, status } = setup({ options: Array.from({ length: 120 }, (_, index) => ({ value: index, label: `Row ${index}` })) })
    await press('ArrowDown')
    expect(rows()).toHaveLength(rowLimit)
    expect(root.querySelector('.ui-option-list__line')?.textContent).toBe('The first 50 of 120. Type to narrow the list.')
    expect(status()).toBe('The first 50 of 120. Type to narrow the list.')
  })

  test('the clear button empties and keeps the focus in the field; none when required or empty', async () => {
    const { root, input, click, emitted, props } = setup({ modelValue: 2 })
    const x = (): Element | null => root.querySelector('button[aria-label="Clear"]')
    // Booleans: a failed comparison of elements prints the whole DOM and never ends.
    await click(x()!)
    for (let wait = 0; x() !== null && wait < 100; wait++) await new Promise((resolve) => setTimeout(resolve, 20)) // it fades
    expect([emitted, document.activeElement === input, x() === null]).toEqual([[null], true, true])
    Object.assign(props, { modelValue: 2, required: '' })
    await flush()
    expect([x() === null, input.required]).toEqual([true, true])
  })

  test('a Field names it and carries its error', async () => {
    const { root, input } = setup({}, (field) => h(Field, { label: 'City', error: 'Choose a city.', required: true }, { default: () => field }))
    expect(root.querySelector('label')?.htmlFor).toBe(input.id)
    expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toBe('Choose a city.')
    expect([input.getAttribute('aria-invalid'), input.required]).toEqual(['true', true])
  })

  test('Escape in a dialog closes the list only and restores the label; the next one is the dialog\'s', async () => {
    const { root, input, type, press, expanded } = setup({ modelValue: 2 }, (field) => h(Dialog, { modelValue: true, title: 'Assign' }, { default: () => field }))
    const reached: string[] = []
    root.querySelector('dialog')!.addEventListener('keydown', (event) => reached.push(event.key))
    await type('ber')
    expect((await press('Escape')).defaultPrevented).toBe(true)
    expect([reached, expanded(), input.value]).toEqual([[], false, 'Köln'])
    expect((await press('Escape')).defaultPrevented).toBe(false)
    expect(reached).toEqual(['Escape'])
  })
})

describe('Combobox with something under its rows', () => {
  usePopovers()
  test('the foot of the list has the focus like the field: Escape goes back into it, leaving both closes the list', async () => {
    const { root } = mount(defineComponent(() => () => h('div', [
      h(Combobox as Component, { modelValue: null, name: 'city', options: cities }, { footer: () => h('button', { type: 'button', id: 'all' }, 'All towns') }),
      h('button', { type: 'button', id: 'after' }, 'After'),
    ])))
    const input = root.querySelector<HTMLInputElement>('input')!
    const open = () => input.getAttribute('aria-expanded') === 'true'
    const link = async () => { key(input, 'ArrowDown'); await flush(); const all = root.querySelector<HTMLElement>('#all')!; all.focus(); await flush(); return all }
    input.focus()
    const all = await link()
    expect([open(), document.activeElement === all]).toEqual([true, true])
    expect(key(all, 'Escape').defaultPrevented).toBe(true)
    await flush()
    expect([open(), document.activeElement === input]).toEqual([false, true])
    await link()
    root.querySelector<HTMLElement>('#after')!.focus()
    await flush()
    expect(open()).toBe(false)
  })
})

describe('Combobox: what a value and an option can be', () => {
  test('a value the options do not hold stands on top of the open list, chosen, and leaving keeps it', async () => {
    const { input, rows, press, active, leave, emitted } = setup({ modelValue: 99 })
    expect(input.value).toBe('99')
    await press('ArrowDown')
    expect([rows()[0]!.getAttribute('data-value'), rows()[0]!.getAttribute('aria-selected'), active(), rows().length]).toEqual(['99', 'true', '99', 5])
    await leave()
    expect([input.value, emitted]).toEqual(['99', []])
  })

  test('the hint of the chosen one is still there: read, and gone while something is typed', async () => {
    const { root, input, type } = setup({ modelValue: 2 })
    const hint = () => root.querySelector('.ui-combobox__hint')
    expect([hint()?.textContent, input.getAttribute('aria-describedby')?.split(' ').includes(hint()!.id)]).toEqual(['North', true])
    await type('Ber')
    expect([hint(), input.getAttribute('aria-describedby')]).toEqual([null, null])
  })

  test('an empty text is no value', () => {
    const { input, root } = setup({ modelValue: '', placeholder: 'Choose a city' })
    expect([input.value, root.querySelector('button[aria-label="Clear"]') === null]).toEqual(['', true])
  })

  test('groups have a heading and a name, the arrows go on from one to the next', async () => {
    const { root, press, active, labels } = setup({ options: [{ value: 'a', label: 'Ada', group: 'Team' }, { value: 'b', label: 'Bo', group: 'Others' }, { value: 'c', label: 'Cem', group: 'Team' }] })
    await press('ArrowDown')
    expect(labels()).toEqual(['Ada', 'Cem', 'Bo'])
    expect([...root.querySelectorAll('[role="group"]')].map((group) => document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent)).toEqual(['Team', 'Others'])
    await press('ArrowDown')
    await press('ArrowDown')
    expect(active()).toBe('b')
  })

  test('what was typed is marked in label and hint, also where it is written with accents', async () => {
    const { root, type } = setup()
    await type('koln')
    expect([...root.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['Köln'])
    await type('eas')
    expect([...root.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['Eas'])
  })

  test('a disabled option says why and cannot be taken', async () => {
    const { root, rows, press, click, emitted } = setup({ options: [{ value: 's', label: 'South', disabled: true, note: 'Full until 15 January.' }, { value: 'n', label: 'North' }] })
    await press('ArrowDown')
    expect(root.querySelector('.ui-option-list__note')?.textContent).toBe('Full until 15 January.')
    await click(rows()[0]!)
    expect(emitted).toEqual([])
  })
})

describe('Combobox: who types fast', () => {
  const twins: ListOption[] = [{ value: 1, label: 'Bo Li Consulting' }, { value: 2, label: 'Bo Li', hint: 'Mannheim' }, { value: 3, label: 'Bo Li', hint: 'Kassel' }]

  test('a whole name is meant, also where the server put another one first', async () => {
    const { asked, search } = server()
    const { type, press, emitted } = setup({ search })
    await type('Bo Li')
    await press('Tab')
    asked.at(-1)!.answer({ options: twins.slice(0, 2), total: 2 })
    await flush()
    expect(emitted).toEqual([2])
  })

  test('two of the same name that nobody has seen are not chosen between', async () => {
    const { asked, search } = server()
    const { root, input, type, press, emitted } = setup({ search })
    await type('Bo Li')
    await press('Tab')
    asked.at(-1)!.answer({ options: twins, total: 3 })
    await flush()
    expect([emitted, input.value, input.validity.customError, root.querySelectorAll('[role="option"]').length]).toEqual([[], 'Bo Li', true, 0])
  })

  test('one that cannot be chosen is not taken for somebody else whose name goes on, before the answer or after it', async () => {
    const options: ListOption[] = [{ value: 1, label: 'Bo Li Consulting' }, { value: 2, label: 'Bo Li', disabled: true, note: 'Orders are on hold' }]
    const { asked, search } = server()
    const slow = setup({ search })
    await slow.type('Bo Li')
    await slow.press('Tab')
    asked.at(-1)!.answer({ options, total: 2 })
    await flush()
    expect([slow.emitted, slow.input.value, slow.input.validity.customError]).toEqual([[], 'Bo Li', true])
    unmountAll()
    const { type, press, leave, emitted, active } = setup({ options })
    await type('Bo Li')
    expect(active()).toBeNull()
    await press('Tab')
    await leave()
    expect(emitted).toEqual([])
  })

  test('one name, and more records than the answer holds: whether it is the only one is known when another name follows it', async () => {
    const { asked, search } = server()
    const { type, press, emitted } = setup({ search })
    await type('Bo Li')
    await press('Enter')
    asked.at(-1)!.answer({ options: twins.slice(1, 2), total: 2 })
    await flush()
    expect(emitted).toEqual([])
    await type('Bo Li ')
    await press('Enter')
    asked.at(-1)!.answer({ options: twins.slice(0, 2), total: 30 })
    await flush()
    expect(emitted).toEqual([2])
  })

  test('spaces alone are nothing typed: required is not met by them', async () => {
    const { input, type } = setup({ modelValue: null, required: true })
    await type('   ')
    expect([input.value, input.validity.valueMissing]).toEqual(['', true])
  })

  test('another record was opened before the answer came: it keeps its own value', async () => {
    const { asked, search } = server()
    const { input, props, type, press, emitted } = setup({ search, modelValue: null })
    await type('Bo')
    await press('Tab')
    props['modelValue'] = 99
    await flush()
    asked.at(-1)!.answer({ options: twins, total: 3 })
    await flush()
    expect([emitted, props['modelValue'], input.value]).toEqual([[], 99, '99'])
  })

  test('a form that is reset: the browser empties the field, the value of the page stays in it', async () => {
    const { root, input, props } = setup({ modelValue: null }, (field) => h('form', [field]))
    props['modelValue'] = 2
    await flush()
    root.querySelector('form')!.reset()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(input.value).toBe('Köln')
  })

  test('two of the same name, and the rows are there: the key takes neither, the arrow does', async () => {
    const { input, type, press, emitted, active, expanded } = setup({ options: twins })
    await type('bo li')
    expect(active()).toBeNull()
    await press('Enter')
    expect([emitted, expanded(), input.value]).toEqual([[], true, 'bo li'])
    await press('ArrowDown')
    await press('Enter')
    expect(emitted).toEqual([2])
  })

  test('another record is opened while the list still waits for the answer: the Enter was not for it, the text stays', async () => {
    const { asked, search } = server()
    const { input, props, type, press, emitted, expanded } = setup({ search, modelValue: null })
    await type('Bo Li C')
    await press('Enter')
    props['modelValue'] = 99
    await flush()
    asked.at(-1)!.answer({ options: twins.slice(0, 1), total: 1 })
    await flush()
    expect([emitted, expanded(), input.value]).toEqual([[], true, 'Bo Li C'])
  })

  test('the changes of the form are discarded while the list is open: it closes, and nothing typed is left', async () => {
    const { root, input, type, leave, emitted, expanded } = setup({ modelValue: 3 }, (field) => h('form', [field]))
    await type('Köln')
    root.querySelector('form')!.reset()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect([expanded(), input.value]).toEqual([false, 'Berlin'])
    await leave()
    expect(emitted).toEqual([])
  })

  test('sent with a key while something is typed: the form does not go with the old value', async () => {
    const { input, type, press, emitted } = setup({ modelValue: 3 })
    await type('Köl')
    expect(input.validity.customError).toBe(true)
    await press('Enter')
    expect([emitted, input.validity.valid]).toEqual([[2], true])
    await type('köln')
    expect(input.validity.valid).toBe(true)
  })

  test('page up and page down go on by a page', async () => {
    const { press, active } = setup({ options: Array.from({ length: 30 }, (_, value) => ({ value, label: `Row ${value}` })) })
    await press('ArrowDown')
    await press('PageDown')
    expect(active()).toBe('6')
    await press('PageDown')
    await press('PageUp')
    await press('PageUp')
    expect(active()).toBe('0')
  })
})

describe('Combobox that creates', () => {
  const offered = (root: HTMLElement): Element | null => root.querySelector('[data-create]')

  test('with nothing else in the list the new one is what is said, not that nothing matches', async () => {
    const { type, status } = setup({ create: (text: string) => ({ value: text, label: text }) })
    await type('Lift')
    expect(status()).toBe('Add “Lift”')
  })

  test('a text that is not in the list is offered as the last row, one that is there is not', async () => {
    const { root, type, press, emitted, selected, input } = setup({ create: (text: string) => ({ value: text.toLowerCase(), label: text }) })
    await type('Berlin')
    expect(offered(root) === null).toBe(true)
    await type('Ber')
    expect(offered(root)?.textContent?.trim()).toBe('Add “Ber”')
    await press('ArrowUp') // from the first row around the end
    expect(input.getAttribute('aria-activedescendant')).toBe(offered(root)!.id)
    await press('Enter')
    expect([emitted, selected, input.value]).toEqual([['ber'], ['Ber'], 'Ber'])
  })

  test('nothing else there: Enter creates; a refusal says why, keeps the text and lets try again', async () => {
    let refuse = true
    const create = async (text: string): Promise<ListOption> => {
      if (refuse) throw Object.assign(new Error('Keep it under ten characters.'), { status: 422 })
      return { value: 7, label: text }
    }
    const { root, type, press, leave, emitted, expanded, input } = setup({ create })
    await type('Zittau an der Neiße')
    await press('Enter')
    await flush()
    expect([root.querySelector('.ui-option-list__failed')?.textContent?.trim(), input.value, expanded()]).toEqual(['Keep it under ten characters.', 'Zittau an der Neiße', true])
    refuse = false
    await press('Enter')
    await flush()
    expect([emitted, expanded()]).toEqual([[7], false])
    await leave()
    expect(emitted).toEqual([7])
  })

  /** A creation the test answers. */
  function making() {
    const asked: { answer: (option: ListOption) => void; refuse: (reason: unknown) => void }[] = []
    return { asked, create: () => new Promise<ListOption>((answer, refuse) => { asked.push({ answer, refuse }) }) }
  }

  test('it is created once, also when Enter is pressed again; left meanwhile the list is gone, and it is taken when it is there', async () => {
    const { asked, create } = making()
    const { input, type, press, leave, emitted, expanded } = setup({ create })
    await type('Zittau')
    await press('Enter')
    await press('Enter')
    await leave()
    expect([asked.length, expanded(), input.value]).toEqual([1, false, 'Zittau'])
    asked[0]!.answer({ value: 7, label: 'Zittau' })
    await flush()
    expect([emitted, input.value, input.validity.valid]).toEqual([[7], 'Zittau', true])
  })

  test('refused after the field was left, the text stays and the field says why', async () => {
    const { asked, create } = making()
    const { input, type, press, leave, emitted } = setup({ create })
    await type('Zittau')
    await press('Enter')
    await leave()
    asked[0]!.refuse(Object.assign(new Error('Zittau is closed.'), { status: 422 }))
    await flush()
    expect([emitted, input.value, input.validationMessage]).toEqual([[], 'Zittau', 'Zittau is closed.'])
  })

  test('Escape while it is made: it is not chosen', async () => {
    const { asked, create } = making()
    const { input, type, press, emitted } = setup({ modelValue: 2, create })
    await type('Zittau')
    await press('Enter')
    await press('Escape')
    asked[0]!.answer({ value: 7, label: 'Zittau' })
    await flush()
    expect([emitted, input.value]).toEqual([[], 'Köln'])
  })
})

describe('Combobox with a search', () => {
  test('opening asks for the first records at once, typing after the pause', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { type, press } = setup({ options: undefined, search })
    await press('ArrowDown')
    expect(asked.map((entry) => entry.text)).toEqual([''])
    await type('b')
    await type(' be ')
    jest.advanceTimersByTime(searchDelay - 1)
    expect(asked).toHaveLength(1)
    expect(asked[0]!.signal.aborted).toBe(true)
    jest.advanceTimersByTime(1)
    expect(asked.map((entry) => entry.text)).toEqual(['', 'be'])
  })

  test('only the newest answer counts; old rows stay inactive until it comes, and Enter takes none of them', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { type, press, labels, active, emitted, status } = setup({ options: undefined, search })
    await press('ArrowDown')
    asked[0]!.answer({ options: [{ value: 7, label: 'Old' }] })
    await flush()
    expect(active()).toBe('7')
    await type('a')
    jest.advanceTimersByTime(searchDelay)
    await type('ab')
    jest.advanceTimersByTime(searchDelay)
    expect([labels(), active(), status()]).toEqual([['Old'], null, ''])
    await press('ArrowDown')
    expect(active()).toBeNull()
    expect(emitted).toEqual([])
    asked[2]!.answer({ options: [{ value: 8, label: 'Abel' }], total: 1 })
    await flush()
    asked[1]!.answer({ options: [{ value: 9, label: 'Stale' }] })
    await flush()
    expect([labels(), active(), status()]).toEqual([['Abel'], '8', '1 result'])
    await press('Enter')
    expect(emitted).toEqual([8])
  })

  test('a failure of an older text changes nothing, and leaving before the answer takes no old row', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { input, type, press, leave, labels, emitted, status } = setup({ options: undefined, search })
    await press('ArrowDown')
    await type('a')
    jest.advanceTimersByTime(searchDelay)
    asked[1]!.answer({ options: [{ value: 8, label: 'Abel' }] })
    await flush()
    asked[0]!.fail()
    await flush()
    expect([labels(), status()]).toEqual([['Abel'], '1 result'])
    await type('Abel')
    await leave()
    expect([emitted, input.value]).toEqual([[], 'Abel'])
  })

  test('Enter before the answer asks at once and takes the first of it when it comes', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { input, type, press, emitted, expanded } = setup({ options: undefined, search })
    await type('ab')
    expect((await press('Enter')).defaultPrevented).toBe(true)
    await press('Enter')
    expect(asked.map(({ text }) => text)).toEqual(['ab'])
    asked[0]!.answer({ options: [{ value: 7, label: 'Abbey', disabled: true }, { value: 8, label: 'Abel' }] })
    await flush()
    expect([emitted, input.value, expanded()]).toEqual([[8], 'Abel', false])
  })

  test('another letter after that Enter takes nothing', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { type, press, emitted, active } = setup({ options: undefined, search })
    await type('ab')
    await press('Enter')
    await type('abe')
    jest.advanceTimersByTime(searchDelay)
    asked[1]!.answer({ options: [{ value: 8, label: 'Abel' }] })
    await flush()
    expect([emitted, active()]).toEqual([[], '8'])
  })

  test('Tab before the answer goes on; the list is gone, a form is not sent before the value is there', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { root, input, type, press, leave, emitted } = setup({ options: undefined, search }, (field) => h(Field, { label: 'City' }, () => field))
    await type('ab')
    expect((await press('Tab')).defaultPrevented).toBe(false)
    await leave()
    expect([input.value, root.querySelector('.ui-option-panel:popover-open')]).toEqual(['ab', null])
    expect(input.validationMessage).toBe('“ab” is still on its way. Try again in a moment.')
    // The browser tells of the typed text when it is left; the Field hears of it with the answer.
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(root.querySelector('.ui-field__error')).toBeNull()
    asked[0]!.answer({ options: [{ value: 8, label: 'Abel' }, { value: 9, label: 'Abbey' }], total: 12 })
    await flush()
    expect([emitted, input.value, input.validity.valid]).toEqual([[8], 'Abel', true])
  })

  test('left with a press before the answer, only an option of that name is taken', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { input, type, leave, emitted } = setup({ options: undefined, search })
    await type('abel')
    await leave()
    asked[0]!.answer({ options: [{ value: 8, label: 'Abel' }] })
    await flush()
    expect([emitted, input.value]).toEqual([[8], 'Abel'])
    await type('ab')
    await leave()
    asked[1]!.answer({ options: [{ value: 9, label: 'Abbey' }] })
    await flush()
    expect([emitted, input.value]).toEqual([[8], 'ab'])
  })

  test('left, and then the server did not answer: the text stays, and the field says why', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { input, type, press, leave } = setup({ options: undefined, search })
    await type('ab')
    await press('Tab')
    await leave()
    asked[0]!.fail()
    await flush()
    expect([input.value, input.validationMessage]).toEqual(['ab', 'Something went wrong. Try again in a moment.'])
  })

  test('opened again it starts without the old rows; unmounting aborts the search', async () => {
    const { asked, search } = server()
    const { root, press, labels } = setup({ options: undefined, search })
    await press('ArrowDown')
    asked[0]!.answer({ options: [{ value: 8, label: 'Abel' }] })
    await flush()
    expect(labels()).toEqual(['Abel'])
    await press('Escape')
    await press('ArrowDown')
    expect([labels(), root.querySelectorAll('.ui-option-list__waiting .ui-skeleton').length]).toEqual([[], 3])
    expect(asked[1]!.signal.aborted).toBe(false)
    unmountAll()
    expect(asked[1]!.signal.aborted).toBe(true)
  })

  test('the chosen label stays without `selected`, and an answer after the close changes nothing', async () => {
    const { asked, search } = server()
    const { input, press, emitted, expanded } = setup({ options: undefined, search })
    await press('ArrowDown')
    asked[0]!.answer({ options: [{ value: 8, label: 'Abel' }] })
    await flush()
    await press('Enter')
    expect([input.value, emitted]).toEqual(['Abel', [8]])
    await press('ArrowDown')
    await press('Escape')
    asked[1]!.answer({ options: [{ value: 9, label: 'Late' }] })
    await flush()
    expect([expanded(), input.value]).toEqual([false, 'Abel'])
  })

  test('a failure is said, and Enter or Retry asks again', async () => {
    const { asked, search } = server()
    const { root, press, click, labels, status, expanded } = setup({ options: undefined, search })
    await press('ArrowDown')
    expect(root.querySelector('.ui-option-list__waiting') === null).toBe(false)
    asked[0]!.fail()
    await flush()
    expect([status(), expanded()]).toEqual(['Something went wrong. Try again in a moment.', false])
    await press('Enter')
    asked[1]!.fail()
    await flush()
    await click(root.querySelector('.ui-option-list__failed button')!)
    asked[2]!.answer({ options: [{ value: 8, label: 'Abel' }] })
    await flush()
    expect(labels()).toEqual(['Abel'])
  })

  test('no result is said; a text is not taken for a label while more records match', async () => {
    jest.useFakeTimers()
    const { asked, search } = server()
    const { root, type, leave, emitted, status } = setup({ options: undefined, search })
    await type('x')
    jest.advanceTimersByTime(searchDelay)
    asked[0]!.answer({ options: [], total: 0 })
    await flush()
    expect([status(), root.querySelector('.ui-option-list__nothing')?.textContent]).toEqual(['Nothing matches “x”.', 'Nothing matches “x”.'])
    await type('Abel')
    jest.advanceTimersByTime(searchDelay)
    asked[1]!.answer({ options: [{ value: 8, label: 'Abel' }], total: 2 })
    await flush()
    await leave()
    expect(emitted).toEqual([])
  })
})
