// Select mounted (D69): the closed field never shows another value than the model's, and a choice comes
// out in the type it went in. The drawn list needs a browser.
import { afterEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, reactive, type Component } from 'vue'
import { key, mount, unmountAll } from '../../scripts/test/mount'
import Field from '../Field/Field.vue'
import type { ListOption } from '../listbox'
import Select from './Select.vue'

const carriers: ListOption[] = [
  { value: 'elbe', label: 'Elbe Kurier', icon: 'truck', hint: '6.90 €' },
  { value: 'own', label: 'Our own van', group: 'In house' },
  { value: 'pickup', label: 'Picked up', group: 'In house', disabled: true },
]

afterEach(unmountAll)

/** `keeps`: the page does not take the new value. */
function setup(initial: Record<string, unknown> = {}, keeps = false) {
  const props = reactive<Record<string, unknown>>({ options: carriers, name: 'carrier', ...initial })
  const emitted: unknown[] = []
  let retries = 0
  const { root } = mount(defineComponent(() => () => h(Field, { label: 'Carrier' }, () => h(Select as Component, {
    ...props,
    onRetry: () => retries++,
    'onUpdate:modelValue': (value: unknown) => {
      emitted.push(value)
      if (!keeps) props['modelValue'] = value
    },
  }))))
  const select = root.querySelector('select')!
  return {
    root, select, props, emitted,
    retries: () => retries,
    shown: () => select.selectedOptions[0]?.textContent?.trim(),
    rows: () => [...select.options].filter((row) => !row.hidden).map((row) => row.textContent?.trim()),
    choose: async (label: string) => {
      select.selectedIndex = [...select.options].findIndex((row) => row.textContent?.trim() === label)
      select.dispatchEvent(new Event('change', { bubbles: true }))
      await nextTick()
      await nextTick()
    },
  }
}

describe('Select shows what the model holds', () => {
  test('nothing chosen shows the placeholder, which is no row, and not the first option', () => {
    const { shown, rows, select } = setup({ modelValue: null, placeholder: 'Choose a carrier' })
    expect(shown()).toBe('Choose a carrier')
    expect(rows()).toEqual(['Elbe Kurier', 'Our own van', 'Picked up'])
    expect(select.value).toBe('')
  })

  test('without a placeholder it says that nothing is set', () => {
    expect(setup({ modelValue: undefined }).shown()).toBe('Not set')
  })

  test('a value the options do not hold stands there as it is, first in the list', async () => {
    const { shown, rows, select, emitted, choose } = setup({ modelValue: 'ferro' })
    expect(shown()).toBe('ferro')
    expect(select.value).toBe('ferro')
    expect(rows()[0]).toBe('ferro')
    expect(emitted).toEqual([])
    await choose('Elbe Kurier')
    expect(shown()).toBe('Elbe Kurier')
    expect(rows()).not.toContain('ferro')
  })

  test('with the label the page knows', () => {
    expect(setup({ modelValue: 'ferro', selected: { value: 'ferro', label: 'Ferrovia Merci' } }).shown()).toBe('Ferrovia Merci')
  })

  test('options that come later, or change their order, move nothing', async () => {
    const { shown, props } = setup({ modelValue: 'own', options: [], loading: true })
    expect(shown()).toBe('own')
    props['options'] = [...carriers].reverse()
    await nextTick()
    expect(shown()).toBe('Our own van')
  })

  test('a form that is reset: the browser goes back to the first option, the field to the value of the page', async () => {
    const { select, props, shown, emitted } = setup({ modelValue: null, placeholder: 'Choose a carrier', required: true })
    const form = document.createElement('form')
    select.closest('.ui-field, .ui-select')!.replaceWith(form)
    form.append(select.closest('.ui-select')!)
    props['modelValue'] = 'own'
    await nextTick()
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect([shown(), select.value, select.validity.valid, emitted]).toEqual(['Our own van', 'own', true, []])
  })

  test('a page that keeps its value keeps the field at it', async () => {
    const { shown, emitted, choose } = setup({ modelValue: 'elbe' }, true)
    await choose('Our own van')
    expect(emitted).toEqual(['own'])
    expect(shown()).toBe('Elbe Kurier')
  })
})

describe('Select chooses', () => {
  test('a number stays a number, and 0 is a value', async () => {
    const { emitted, choose, shown, props } = setup({ modelValue: 25, options: [0, 25, 50].map((value) => ({ value, label: `${value} rows` })) })
    await choose('50 rows')
    await choose('0 rows')
    expect(emitted).toEqual([50, 0])
    expect(props['modelValue']).toBe(0)
    expect(shown()).toBe('0 rows')
  })

  test('the row for nothing answers null and can be reached again', async () => {
    const { shown, emitted, choose, rows } = setup({ modelValue: null, none: 'No carrier' })
    expect(shown()).toBe('No carrier')
    expect(rows()[0]).toBe('No carrier')
    await choose('Elbe Kurier')
    await choose('No carrier')
    expect(emitted).toEqual(['elbe', null])
  })

  test('groups are groups for the system list too', () => {
    const { select } = setup({ modelValue: 'elbe' })
    const group = select.querySelector('optgroup')!
    expect(group.label).toBe('In house')
    expect(group.querySelectorAll('option')).toHaveLength(2)
  })

  test('nothing chosen is nothing, also where an option has the empty text for its value: required holds the form', async () => {
    const { shown, select, props } = setup({ modelValue: null, required: true, placeholder: 'Choose a carrier', options: [...carriers, { value: '', label: 'Unspecified' }] })
    expect([shown(), select.validity.valueMissing]).toEqual(['Choose a carrier', true])
    props['modelValue'] = ''
    await nextTick()
    expect(shown()).toBe('Unspecified')
  })

  test('the list of the system draws nothing: there hint and note stand behind the label, of the chosen one only what the closed field has room for', async () => {
    const { select, shown } = setup({ modelValue: 'elbe', options: [...carriers, { value: 'rail', label: 'Rail', disabled: true, note: 'Not before March' }, { value: 'bike', label: 'Bike', note: 'Up to 12 kg' }] })
    await nextTick()
    expect(shown()).toBe('Elbe Kurier')
    expect([...select.options].map((row) => row.label)).toEqual(['Elbe Kurier, 6.90 €', 'Rail, Not before March', 'Bike, Up to 12 kg', 'Our own van', 'Picked up'])
    // Safari shows no value in a list of the system that has a button in it.
    expect(select.querySelector('button')).toBeNull()
  })
})

describe('Select that cannot be changed', () => {
  test('to read only: no key opens or changes it, Tab goes on, the value is sent', () => {
    const { select, rows } = setup({ modelValue: 'elbe', readonly: true })
    expect(select.disabled).toBe(false)
    expect(rows()).toEqual(['Elbe Kurier'])
    expect(key(select, 'ArrowDown').defaultPrevented).toBe(true)
    expect(key(select, 'Tab').defaultPrevented).toBe(false)
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    select.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
  })

  test('to read only: what it says can be copied, and without a value it does not hold up a form', () => {
    const { select } = setup({ modelValue: null, readonly: true, required: true })
    expect(select.checkValidity()).toBe(true)
    expect(key(select, 'c', { metaKey: true }).defaultPrevented).toBe(false)
    expect(key(select, 'e').defaultPrevented).toBe(true)
  })

  test('options that did not come: says so, described by it, and asks again', () => {
    const { root, select, shown, retries } = setup({ modelValue: null, options: [], failed: true })
    expect(shown()).toBe('The list did not load.')
    const described = select.getAttribute('aria-describedby')!.split(' ').map((id) => root.querySelector(`#${CSS.escape(id)}`)?.textContent)
    expect(described).toContain('The list did not load.')
    ;[...root.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Retry')!.click()
    // The button goes with what failed.
    expect([retries(), document.activeElement === select]).toEqual([1, true])
  })

  test('a list that is empty says so when it opens', () => {
    expect(setup({ modelValue: null, options: [], placeholder: 'Choose' }).rows()).toEqual(['There is nothing to choose from yet.'])
  })

  test('on its way: busy, and the value it has stays', () => {
    const { select, shown } = setup({ modelValue: 'elbe', options: [], selected: carriers[0], loading: true })
    expect(select.getAttribute('aria-busy')).toBe('true')
    expect(shown()).toBe('Elbe Kurier')
  })
})
