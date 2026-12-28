// LiveChanges mounted: a conflict stands in the Field it is about, with the other value as a person reads
// it; Save stops there; either Button settles it and gives the focus back to the field.
import { afterEach, expect, spyOn, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { calls, live, type Customer, type UpdateCustomer } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import CheckboxGroup from '../../Checkbox/CheckboxGroup.vue'
import Combobox from '../../Combobox/Combobox.vue'
import Select from '../../Select/Select.vue'
import Switch from '../../Switch/Switch.vue'
import { labelOf, readingOf } from './controls'
import LiveChanges from './LiveChanges.vue'
import { useLiveForm, type LiveFormState } from './liveForm'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

let form: LiveFormState<Customer, UpdateCustomer>
const shown = ref(true)
const Host = defineComponent({
  setup() {
    form = useLiveForm({
      target: live['customers.item'], params: { id: 'cus-001' }, call: calls.updateCustomer, by: () => 'Mirela Popescu',
      pick: ({ name, country, note }: Customer): UpdateCustomer => ({ name, country, note }),
    })
    const fields = form.fields as Record<string, string>
    const bind = (name: string) => ({ name, modelValue: fields[name], 'onUpdate:modelValue': (value: unknown) => (fields[name] = String(value)) })
    return () => h('form', form.form, [
      h(Field, { label: 'Name', required: true, error: form.errors['name'] }, () => h(Input, bind('name'))),
      shown.value ? h(Field, { label: 'Country' }, () => h(Select, { ...bind('country'), options: [{ value: 'DE', label: 'Germany' }, { value: 'AT', label: 'Austria' }] })) : null,
      h(LiveChanges as Component, { form }),
      h('button', { type: 'submit' }, 'Save'),
    ])
  },
})

async function open(): Promise<HTMLElement> {
  shown.value = true
  view = mount(Host)
  await settle()
  return view.root
}
const push = async (patch: Partial<Customer>): Promise<void> => {
  view!.engine.store.update('customers', 'cus-001', patch)
  await settle()
}
const stored = (): Customer => view!.engine.store.tables.customers[0] as Customer
const button = (root: HTMLElement, words: string): HTMLButtonElement => [...root.querySelectorAll('button')].find((each) => each.textContent?.trim() === words)!

test('the other value stands in the Field, in the words of the control, and is read out', async () => {
  const root = await open()
  form.fields.country = 'DE '
  await push({ country: 'AT' })
  const line = root.querySelector('[data-conflict="country"]')!
  expect(line.closest('.ui-field')?.querySelector('label')?.textContent).toContain('Country')
  expect(line.textContent).toContain('Mirela Popescu changed this to Austria')
  expect(root.querySelector('.ui-live-changes [role="status"]')?.textContent).toBe('Country: Mirela Popescu changed this to Austria')
})

test('Save stops at the conflict; "Use theirs" takes the other value and there is nothing to save', async () => {
  const root = await open()
  form.fields.name = 'Mine'
  await push({ name: 'Theirs' })
  root.querySelector('form')!.requestSubmit()
  await settle()
  expect(stored().name).toBe('Theirs')
  expect(document.activeElement).toBe(button(root, 'Use theirs'))
  button(root, 'Use theirs').click()
  await settle()
  const input = root.querySelector<HTMLInputElement>('[name="name"]')!
  expect([input.value, form.dirty.value, document.activeElement === input, root.querySelectorAll('[data-conflict]').length]).toEqual(['Theirs', false, true, 0])
})

test('Save over a conflict shows which one it is about, also when it was pressed with a pointer', async () => {
  const root = await open()
  form.fields.name = 'Mine'
  await push({ name: 'Theirs' })
  const line = root.querySelector<HTMLElement>('[data-conflict]')!
  expect(line.dataset['asked']).toBeUndefined()
  expect(await form.save(root.querySelector('form'))).toBe(false)
  expect(line.dataset['asked']).toBe('')
})

test('a changed field says what stood there, and a press puts it back for this field alone', async () => {
  const root = await open()
  const [name, country] = [form.fields.name, 'DE']
  form.fields.name = 'Mine'
  form.fields.country = 'AT'
  form.fields.note = 'Nowhere on the page'
  await settle()
  const before = (field: string): HTMLButtonElement => root.querySelector<HTMLButtonElement>(`[data-before="${field}"]`)!
  expect(before('name').closest('.ui-field')?.querySelector('input')?.name).toBe('name')
  expect([before('name').textContent, before('country').textContent, before('note')]).toEqual([`was ${name}`, 'was Germany', null as never])
  expect(before('country').getAttribute('aria-label')).toBe('Put back Country. was Germany')
  // Before its control and a stop only from there: Shift and Tab reach it, the Tab key passes it.
  expect(before('name').compareDocumentPosition(before('name').closest('.ui-field')!.querySelector('input')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  root.querySelector<HTMLInputElement>('input[name="name"]')!.focus()
  await settle(1)
  expect([before('name').tabIndex, before('country').tabIndex]).toEqual([0, -1])
  await new Promise((resolve) => setTimeout(resolve, 2))
  before('name').click()
  await settle()
  expect([form.fields.name, before('name'), form.touched.value]).toEqual([name!, null as never, ['country', 'note']])
  expect((document.activeElement as HTMLInputElement).name).toBe('name')
  form.fields.country = country
  await settle()
  expect(root.querySelector('[data-before]')).toBeNull()
})

test('where both have changed a field, one line speaks about it', async () => {
  const root = await open()
  form.fields.name = 'Mine'
  await push({ name: 'Theirs' })
  expect(root.querySelectorAll('[data-before]')).toHaveLength(0)
  form.keep('name')
  await settle()
  expect(root.querySelector('[data-before="name"]')?.textContent).toBe('was Theirs')
})

test('a value reads as the page shows it; what the page shows in other words is not told', async () => {
  const days = [{ value: 'mo', label: 'Monday' }, { value: 'we', label: 'Wednesday' }]
  view = mount(defineComponent({
    setup: () => () => h('form', [
      h(Field, { label: 'Days', group: true }, () => h(CheckboxGroup as Component, { modelValue: ['mo'], name: 'days', options: days })),
      h(Field, { label: 'Terms' }, () => h(Combobox as Component, { modelValue: '30', name: 'terms', options: [{ value: '30', label: '30 days net' }] })),
      h(Field, { label: 'Credit' }, () => h(Input, { modelValue: '50.00', name: 'credit' })),
      h(Switch, { modelValue: true, name: 'digest', label: 'Weekly digest' }),
    ]),
  }))
  await settle()
  const root = view.root.querySelector('form')!
  const as = { t: (key: string) => key, locale: 'en' }
  expect(readingOf(root, 'days', ['mo', 'we'], ['mo'], as)).toBe('Monday and Wednesday')
  expect(readingOf(root, 'terms', '14', '30', as)).toBeUndefined()
  // Cents under a field in euros: 200,000 would be wrong by a hundred times.
  expect(readingOf(root, 'credit', 200_000, 5_000, as)).toBeUndefined()
  expect(readingOf(root, 'digest', false, true, as)).toBe('ui.no')
  expect([labelOf(root, 'digest'), labelOf(root, 'days'), labelOf(root, 'terms')]).toEqual(['Weekly digest', 'Days', 'Terms'])
})

test('"Keep mine" lets the next Save send it', async () => {
  const root = await open()
  form.fields.name = 'Mine'
  await push({ name: 'Theirs' })
  button(root, 'Keep mine').click()
  await settle()
  root.querySelector('form')!.requestSubmit()
  await settle()
  expect(stored().name).toBe('Mine')
})

test('emptied by somebody else is said in words', async () => {
  const root = await open()
  form.fields.name = 'Mine'
  await push({ name: '' })
  expect(root.querySelector('[data-conflict]')?.textContent).toContain('Mirela Popescu emptied this.')
})

test('a field that is not on the page has its line where the piece stands, with its name', async () => {
  const root = await open()
  form.fields.note = 'Mine'
  await push({ note: 'Theirs' })
  expect(root.querySelector('.ui-live-changes [data-conflict="note"]')?.textContent).toContain('note: Mirela Popescu changed this to Theirs')
})

test('a value that came in by itself marks its Field, one that was there from the start does not', async () => {
  const root = await open()
  expect(root.querySelector('[data-pushed]')).toBeNull()
  await push({ name: 'Theirs' })
  const field = root.querySelector('[data-pushed]')
  expect(field?.querySelector('input')?.name).toBe('name')
  field?.dispatchEvent(new Event('animationend'))
  expect(root.querySelector('[data-pushed]')).toBeNull()
})

test('a Field that goes leaves its question behind: Save does not write over what nobody could answer', async () => {
  const root = await open()
  form.fields.country = 'DE '
  await push({ country: 'AT' })
  shown.value = false
  await settle()
  expect(root.querySelector('.ui-live-changes [data-conflict="country"]')?.textContent).toContain('country: Mirela Popescu changed this to AT')
  expect(await form.save(root.querySelector('form'))).toBe(false)
  expect(stored().country).toBe('AT')
  shown.value = true
  await settle()
  expect(root.querySelector('.ui-field [data-conflict="country"]')).not.toBeNull()
})

test('Save stops for an open question also from a button that names no form', async () => {
  const root = await open()
  form.fields.name = 'Mine'
  await push({ name: 'Theirs' })
  expect(await form.save()).toBe(false)
  expect([stored().name, document.activeElement]).toEqual(['Theirs', button(root, 'Use theirs')])
})

test('to the keyboard words that are cut are shown when it comes there, and the first press puts back', async () => {
  const root = await open()
  const name = form.fields.name
  form.fields.name = 'Mine'
  await settle()
  const before = root.querySelector<HTMLButtonElement>('[data-before="name"]')!
  const matches = before.matches.bind(before)
  before.matches = (query: string) => query === ':focus-visible' || matches(query)
  root.querySelector<HTMLInputElement>('input[name="name"]')!.focus()
  await settle(1)
  before.focus()
  await settle(1)
  expect(before.dataset['opened']).toBe('true')
  root.querySelector<HTMLInputElement>('input[name="name"]')!.focus()
  await settle(1)
  expect(before.dataset['opened']).toBeUndefined()
  before.focus()
  await settle(1)
  before.click()
  await settle(1)
  expect(form.fields.name).toBe(name!)
})

test('under a finger words that are cut are shown first, and put back by the second press', async () => {
  const root = await open()
  const name = form.fields.name
  form.fields.name = 'Mine'
  await settle()
  const finger = spyOn(globalThis, 'matchMedia').mockImplementation((query) => ({ matches: query === '(hover: none)' }) as MediaQueryList)
  const before = root.querySelector<HTMLButtonElement>('[data-before="name"]')!
  before.click()
  await settle(1)
  expect([before.dataset['opened'], form.fields.name]).toEqual(['true', 'Mine'])
  before.click()
  await settle(1)
  expect(form.fields.name).toBe(name!)
  finger.mockRestore()
})
