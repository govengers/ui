// Combobox mounted (D69, D114): what opens and closes it, what each way of leaving emits, the
// newest answer of a search, and the listbox contract. Placement and the top layer need a browser.
import { afterEach, describe, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { key, mount } from '../../scripts/test/mount'
import Dialog from '../Dialog/Dialog.vue'
import Field from '../Field/Field.vue'
import Combobox from './Combobox.vue'
import { rowLimit, searchDelay, type ComboboxOption, type ComboboxResult } from './combobox'

const cities: ComboboxOption[] = [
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
      onSelect: (option: ComboboxOption) => selected.push(option.label),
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
    labels: () => [...root.querySelectorAll('[role="option"] .ui-combobox__text > :first-child')].map((label) => label.textContent),
    active: () => (input.getAttribute('aria-activedescendant') ? document.getElementById(input.getAttribute('aria-activedescendant')!)?.getAttribute('data-value') : null),
    expanded: () => input.getAttribute('aria-expanded') === 'true',
    status: () => root.querySelector('[role="status"]')?.textContent,
  }
}

/** A search whose answers the test gives, in any order. */
function server() {
  const asked: { text: string; signal: AbortSignal; answer: (result: ComboboxResult) => void; fail: () => void }[] = []
  const search = (text: string, signal: AbortSignal) => new Promise<ComboboxResult>((resolve, reject) => asked.push({ text, signal, answer: resolve, fail: () => reject(new Error('offline')) }))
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
    expect([...list.children].every((child) => child.getAttribute('role') === 'option')).toBe(true)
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

  test('leaving restores the label, takes a text that names one option, or drops an emptied value', async () => {
    const { input, type, leave, emitted, expanded } = setup({ modelValue: 3 })
    await type('Berl')
    await leave()
    expect([input.value, emitted, expanded()]).toEqual(['Berlin', [], false])
    await type('KOLN')
    await leave()
    expect([input.value, emitted]).toEqual(['Köln', [2]])
    await type('')
    await leave()
    expect([input.value, emitted]).toEqual(['', [2, null]])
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

  test('a long list shows its first rows and says so', async () => {
    const { press, rows, root, status } = setup({ options: Array.from({ length: 120 }, (_, index) => ({ value: index, label: `Row ${index}` })) })
    await press('ArrowDown')
    expect(rows()).toHaveLength(rowLimit)
    expect(root.querySelector('.ui-combobox__footer')?.textContent).toBe('The first 50 of 120. Type to narrow the list.')
    expect(status()).toBe('The first 50 of 120. Type to narrow the list.')
  })

  test('the clear button empties and keeps the focus in the field; none when required or empty', async () => {
    const { root, input, click, emitted, props } = setup({ modelValue: 2 })
    const x = (): Element | null => root.querySelector('button[aria-label="Clear"]')
    // Booleans: a failed comparison of elements prints the whole DOM and never ends.
    await click(x()!)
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

  test('only the newest answer counts; old rows stay inactive until it comes, and Enter picks nothing', async () => {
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
    expect((await press('Enter')).defaultPrevented).toBe(true)
    await press('Tab')
    expect(emitted).toEqual([])
    asked[2]!.answer({ options: [{ value: 8, label: 'Abel' }], total: 1 })
    await flush()
    asked[1]!.answer({ options: [{ value: 9, label: 'Stale' }] })
    await flush()
    expect([labels(), active(), status()]).toEqual([['Abel'], '8', '1 result'])
    await press('Enter')
    expect(emitted).toEqual([8])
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
    expect(root.querySelector('.ui-combobox__footer')?.textContent).toBe('Loading')
    asked[0]!.fail()
    await flush()
    expect([status(), expanded()]).toEqual(['Search failed', false])
    await press('Enter')
    asked[1]!.fail()
    await flush()
    await click(root.querySelector('.ui-combobox__failed button')!)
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
    expect([status(), root.querySelector('.ui-combobox__footer')?.textContent]).toEqual(['No results', 'No results'])
    await type('Abel')
    jest.advanceTimersByTime(searchDelay)
    asked[1]!.answer({ options: [{ value: 8, label: 'Abel' }], total: 2 })
    await flush()
    await leave()
    expect(emitted).toEqual([])
  })
})
