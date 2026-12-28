// ValuePicker mounted (D69): what opens and closes it, where the focus is afterwards, and what is
// emitted for one value, for several and for several records. The rows are tested with OptionList.
import { afterEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { key, mount, unmountAll } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import DateField from '../DateField/DateField.vue'
import type { ListOption } from '../listbox'
import ValuePicker from './ValuePicker.vue'

const states: ListOption[] = [
  { value: 'open', label: 'Open', icon: 'circle' }, { value: 'running', label: 'In progress' }, { value: 'parts', label: 'Waiting for parts', disabled: true }, { value: 'done', label: 'Done' },
]
const labels: ListOption[] = ['Car door', 'Contract', 'Drive', 'Emergency call', 'Hydraulics', 'Inspection', 'Shaft lighting', 'Warranty'].map((label) => ({ value: label, label }))

usePopovers()
afterEach(unmountAll)

async function flush(): Promise<void> {
  for (let round = 0; round < 8; round++) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 2))
}

function setup(initial: Record<string, unknown>, slots: Record<string, () => unknown> = {}) {
  const props = reactive<Record<string, unknown>>({ label: 'Status', options: states, ...initial })
  const emitted: unknown[] = []
  const partly: unknown[] = []
  let closed = 0
  const { root } = mount(defineComponent(() => () => h('div', [
    h('input', { name: 'before' }),
    h(ValuePicker as Component, {
      ...props,
      'onUpdate:modelValue': (value: unknown) => { emitted.push(value); props['modelValue'] = value },
      'onUpdate:partly': (value: unknown) => { partly.push(value); props['partly'] = value },
      onClose: () => closed++,
    }, slots),
    h('button', { id: 'after' }, 'After'),
  ])))
  const button = () => root.querySelector<HTMLButtonElement>('.ui-value-picker__value')!
  return {
    root, props, emitted, partly, button,
    closed: () => closed,
    open: async () => { button().focus(); button().click(); await flush() },
    isOpen: () => button().getAttribute('aria-expanded') === 'true',
    press: async (name: string, on: Element = document.activeElement!) => { const event = key(on, name); await flush(); return event },
    take: async (label: string) => {
      ;[...root.querySelectorAll<HTMLElement>('[role="option"]')].find((row) => row.querySelector('.ui-option-list__label')?.textContent === label)!.click()
      await flush()
    },
  }
}

describe('one value', () => {
  test('says what it opens: the rows alone, or a panel with a field in it', async () => {
    const few = setup({ modelValue: 'running' })
    await few.open()
    expect([few.button().getAttribute('aria-haspopup'), few.root.querySelector('[role="dialog"]')]).toEqual(['listbox', null])
    const many = setup({ modelValue: null, options: labels, label: 'Labels' })
    await many.open()
    expect([many.button().getAttribute('aria-haspopup'), many.root.querySelector('[role="dialog"]')?.getAttribute('aria-label')]).toEqual(['dialog', 'Labels'])
  })

  test('is named with what it is, and the list with the same word', async () => {
    const { button, open, root } = setup({ modelValue: 'running' })
    expect(button().getAttribute('aria-label')).toBe('Status: In progress')
    await open()
    expect(root.querySelector('[role="listbox"]')!.getAttribute('aria-label')).toBe('Status')
    expect(root.querySelector('[role="option"][aria-selected="true"]')!.textContent).toContain('In progress')
  })

  test('is taken with a press, closes, and gives the focus back', async () => {
    const { root, open, take, emitted, isOpen, button, closed } = setup({ modelValue: 'running' })
    await open()
    expect(root.querySelector('[role="listbox"]') === document.activeElement).toBe(true)
    await take('Done')
    expect(emitted).toEqual(['done'])
    expect(isOpen()).toBe(false)
    expect(closed()).toBe(1)
    expect(document.activeElement).toBe(button())
  })

  test('the same again closes and says nothing', async () => {
    const { open, take, emitted, isOpen } = setup({ modelValue: 'running' })
    await open()
    await take('In progress')
    expect(emitted).toEqual([])
    expect(isOpen()).toBe(false)
  })

  test('by keys alone: down opens, a letter jumps, Enter takes', async () => {
    const { button, press, emitted } = setup({ modelValue: 'running' })
    button().focus()
    await press('ArrowDown')
    await press('d')
    await press('Enter')
    expect(emitted).toEqual(['done'])
    expect(document.activeElement).toBe(button())
  })

  test('Escape closes it, changes nothing, and is not the dialog\'s around it', async () => {
    const { open, press, emitted, isOpen, button } = setup({ modelValue: 'running' })
    await open()
    const event = await press('Escape')
    expect(event.defaultPrevented).toBe(true)
    expect(isOpen()).toBe(false)
    expect(emitted).toEqual([])
    expect(document.activeElement).toBe(button())
  })

  test('Escape in a field of the footer takes back what was typed, the next one closes the panel', async () => {
    const { open, press, isOpen, root } = setup({ modelValue: 'running' }, { footer: () => h(DateField, { modelValue: '2027-01-08', 'aria-label': 'Another day' }) })
    await open()
    const field = root.querySelector<HTMLInputElement>('.ui-option-list__footer input')!
    field.focus()
    const before = field.value
    field.value = 'tomorrow'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await press('Escape')
    expect([isOpen(), field.value]).toEqual([true, before])
    await press('Escape')
    expect(isOpen()).toBe(false)
  })

  test('Tab closes it and goes on from the value', async () => {
    const { open, press, isOpen, button } = setup({ modelValue: 'running' })
    await open()
    const event = await press('Tab')
    expect(event.defaultPrevented).toBe(false)
    expect(isOpen()).toBe(false)
    expect(document.activeElement).toBe(button())
  })

  test('the row for nobody answers null, and is the chosen one then', async () => {
    const { open, take, emitted, button, root } = setup({ modelValue: 'done', none: 'Nobody yet' })
    await open()
    await take('Nobody yet')
    expect(emitted).toEqual([null])
    expect(button().textContent).toContain('Nobody yet')
    await open()
    expect(root.querySelector('[role="option"][aria-selected="true"]')!.textContent).toContain('Nobody yet')
  })

  test('a value nobody knows is shown as itself', () => {
    expect(setup({ modelValue: 'on-hold' }).button().getAttribute('aria-label')).toBe('Status: on-hold')
  })

  test('nothing says that nothing is set', () => {
    expect(setup({ modelValue: null }).button().getAttribute('aria-label')).toBe('Status: Not set')
  })
})

describe('several values', () => {
  test('stay open while they are ticked, and are an array', async () => {
    const { open, take, emitted, isOpen, root } = setup({ modelValue: ['Warranty'], label: 'Labels', options: labels })
    await open()
    expect(root.querySelector('[role="combobox"]')).not.toBeNull()
    await take('Drive')
    await take('Warranty')
    expect(emitted).toEqual([['Warranty', 'Drive'], ['Drive']])
    expect(isOpen()).toBe(true)
  })

  test('two are named, the rest counted, all of them read out', () => {
    const { button } = setup({ modelValue: ['Drive', 'Contract', 'Warranty'], label: 'Labels', options: labels })
    expect(button().textContent).toContain('Drive, Contract')
    expect(button().textContent).toContain('+1')
    expect(button().getAttribute('aria-label')).toBe('Labels: Drive, Contract, Warranty')
  })

  test('what only some records have is set for all with one press', async () => {
    const { open, take, emitted, partly } = setup({ modelValue: ['Drive'], partly: ['Contract', 'Warranty'], label: 'Labels', options: labels })
    await open()
    await take('Contract')
    expect(partly).toEqual([['Warranty']])
    expect(emitted).toEqual([['Drive', 'Contract']])
  })
})

describe('its key', () => {
  test('opens it from the page, not out of a text field', async () => {
    const { root, press, isOpen, button } = setup({ modelValue: 'running', shortcut: 's' })
    expect(button().getAttribute('aria-keyshortcuts')).toBe('S')
    const field = root.querySelector<HTMLInputElement>('input[name="before"]')!
    field.focus()
    await press('s', field)
    expect(isOpen()).toBe(false)
    field.blur()
    await press('s', document.body)
    expect(isOpen()).toBe(true)
  })

  test('does nothing while it is disabled or to read only', async () => {
    const off = setup({ modelValue: 'running', shortcut: 's', disabled: true })
    await off.press('s', document.body)
    expect(off.isOpen()).toBe(false)
    unmountAll()
    const read = setup({ modelValue: 'running', shortcut: 's', readonly: true })
    await read.press('s', document.body)
    expect(read.root.querySelector('[role="listbox"]')).toBeNull()
    expect(read.root.querySelector('button.ui-value-picker__value')).toBeNull()
  })
})
