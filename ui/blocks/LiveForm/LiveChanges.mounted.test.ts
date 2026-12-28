// LiveChanges mounted: a conflict stands in the Field it is about, with the other value as a person reads
// it; Save stops there; either Button settles it and gives the focus back to the field.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, type Component } from 'vue'
import { calls, live, type Customer, type UpdateCustomer } from '../../../demo/src/fake/api'
import { mount, settle, type Mounted } from '../../../scripts/test/mount'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import Select from '../../Select/Select.vue'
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

test('Save stops at the conflict; "Use this" takes the other value and there is nothing to save', async () => {
  const root = await open()
  form.fields.name = 'Mine'
  await push({ name: 'Theirs' })
  root.querySelector('form')!.requestSubmit()
  await settle()
  expect(stored().name).toBe('Theirs')
  expect(document.activeElement).toBe(button(root, 'Use this'))
  button(root, 'Use this').click()
  await settle()
  const input = root.querySelector<HTMLInputElement>('[name="name"]')!
  expect([input.value, form.dirty.value, document.activeElement === input, root.querySelectorAll('[data-conflict]').length]).toEqual(['Theirs', false, true, 0])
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

test('a Field that goes takes its line with it', async () => {
  const root = await open()
  form.fields.country = 'DE '
  await push({ country: 'AT' })
  shown.value = false
  await nextTick()
  expect(root.querySelector('[data-conflict]')).toBeNull()
})
