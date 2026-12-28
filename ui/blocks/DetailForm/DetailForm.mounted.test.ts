// DetailForm mounted (D69): a refused save puts the focus on the first refused control in DOM
// order (01-I); leaving a refused field with another value clears its error (settle, D96), but
// not while the press that took the focus away is still down. The bar says where the form stands,
// takes a discard back, and leaving with unsaved edits asks in the page.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { calls, live, type Customer, type UpdateCustomer } from '../../../demo/src/fake/api'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import { useLiveForm } from '../LiveForm/liveForm'
import DetailForm from './DetailForm.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

type Fields = Record<string, string>

let saves = 0
let router: Router

// Country renders before name, against the order of `pick` and of the server's errors.
const Host = defineComponent({
  setup() {
    saves = 0
    router = useRouter()
    const form = useLiveForm({
      target: live['customers.item'], params: { id: 'cus-001' }, call: calls.updateCustomer,
      pick: (customer: Customer): UpdateCustomer => ({ name: customer.name, country: customer.country }),
    })
    const control = (fields: Fields, errors: Fields, name: string) => h(Field, { label: name === 'name' ? 'Name' : 'Country', error: errors[name] }, () => h(Input, {
      name, modelValue: fields[name], 'onUpdate:modelValue': (value: string | number | null) => (fields[name] = String(value)),
    }))
    return () => h(DetailForm as Component, { form, title: 'Customer', action: 'updateCustomer', onSaved: () => (saves += 1) }, {
      default: ({ fields, errors }: { fields: Fields; errors: Fields }) => [control(fields, errors, 'country'), control(fields, errors, 'name')],
    })
  },
})

function input(root: HTMLElement, name: string): HTMLInputElement {
  const element = root.querySelector<HTMLInputElement>(`input[name="${name}"]`)
  if (element === null) throw new Error(`no input ${name}`)
  return element
}

function type(element: HTMLInputElement, value: string): void {
  element.value = value
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

/** Empties name and country and saves with a click on Save; the fake refuses both. */
async function refusedSave(): Promise<HTMLElement> {
  view = mount(Host)
  await settle()
  const { root } = view
  type(input(root, 'name'), '')
  type(input(root, 'country'), ' ')
  await settle(1)
  const save = root.querySelector<HTMLButtonElement>('[data-action="updateCustomer"]')
  save?.focus()
  save?.click()
  await settle()
  return root
}

test('a refused save focuses the first refused control in DOM order', async () => {
  const root = await refusedSave()
  expect(root.querySelectorAll('[aria-invalid="true"]')).toHaveLength(2)
  expect(document.activeElement).toBe(input(root, 'country'))
})

test('leaving a refused field clears its error only when its value changed', async () => {
  const root = await refusedSave()
  input(root, 'name').dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  await settle(1)
  expect(input(root, 'name').getAttribute('aria-invalid')).toBe('true')
  type(input(root, 'country'), 'FR')
  input(root, 'country').dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  await settle(1)
  expect(input(root, 'country').hasAttribute('aria-invalid')).toBe(false)
  expect(input(root, 'name').getAttribute('aria-invalid')).toBe('true')
})

test('a corrected field keeps its error line while the press on Save is down', async () => {
  const root = await refusedSave()
  const save = root.querySelector<HTMLButtonElement>('[data-action="updateCustomer"]')
  if (save === null) throw new Error('no Save')
  type(input(root, 'country'), 'FR')
  save.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }))
  input(root, 'country').dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  await settle()
  expect(input(root, 'country').getAttribute('aria-invalid')).toBe('true')
  save.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }))
  await settle()
  expect(input(root, 'country').hasAttribute('aria-invalid')).toBe(false)
})

const lead = (root: HTMLElement): string => root.querySelector('.ui-form-state__words')?.textContent?.trim().replace(/\s+/g, ' ') ?? ''
const button = (root: HTMLElement, words: string): HTMLButtonElement | undefined => [...root.querySelectorAll('button')].find((each) => each.textContent?.trim() === words)
/** Vue drops a click of the millisecond in which its button came. */
const drawn = () => new Promise((resolve) => setTimeout(resolve, 2))
const stored = () => view!.engine.store.tables.customers[0]!

async function open(): Promise<HTMLElement> {
  view = mount(Host)
  await settle()
  return view.root
}

test('the bar names what changed, saves, says when, and offers Discard only while there is something', async () => {
  const root = await open()
  expect([lead(root), button(root, 'Discard')]).toEqual(['', undefined])
  type(input(root, 'name'), 'Hotel Kranichhof GmbH')
  type(input(root, 'country'), 'AT')
  await settle(1)
  expect(lead(root)).toBe('Changed: Name and Country')
  expect(button(root, 'Discard')).toBeDefined()
  button(root, 'Save')?.click()
  await settle()
  expect([stored().name, saves]).toEqual(['Hotel Kranichhof GmbH', 1])
  expect(lead(root)).toMatch(/^Saved at \d/)
  expect(button(root, 'Discard')).toBeUndefined()
})

test('Save without a change says so and sends nothing', async () => {
  const root = await open()
  button(root, 'Save')?.click()
  await settle()
  expect([lead(root), saves]).toEqual(['Nothing has changed', 0])
})

test('the names of several wrong fields lead to them; one that is right again leaves the line', async () => {
  const root = await refusedSave()
  await settle()
  expect(lead(root)).toBe('Still to correct: Country and Name')
  await drawn()
  button(root, 'Name')?.click()
  expect(document.activeElement).toBe(input(root, 'name'))
  type(input(root, 'name'), 'Bea')
  input(root, 'name').dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  await settle()
  expect(lead(root)).toBe('Not saved')
})

test('Save over a conflict says what is to be decided first', async () => {
  const root = await open()
  type(input(root, 'name'), 'Mine')
  view!.engine.store.update('customers', 'cus-001', { name: 'Theirs' })
  await settle()
  expect(lead(root)).toBe('Also changed by somebody else: Name')
  button(root, 'Save')?.click()
  await settle()
  expect([lead(root), stored().name]).toEqual(['Not saved. Choose first: Name', 'Theirs'])
  await drawn()
  button(root, 'Keep mine')?.click()
  await settle()
  expect(lead(root)).toBe('Changed: Name')
})

test('somebody deletes the record while one types: it is said at once, and what was typed stays', async () => {
  const root = await open()
  type(input(root, 'name'), 'An hour of work')
  view!.engine.store.remove('customers', 'cus-001')
  await settle()
  expect(lead(root)).toBe('This is no longer there. Somebody may have deleted it.')
  expect(input(root, 'name').value).toBe('An hour of work')
})

test('Discard can be taken back, and the keyboard finds the way', async () => {
  const root = await open()
  const before = input(root, 'name').value
  type(input(root, 'name'), 'Something else')
  await settle(1)
  await drawn()
  button(root, 'Discard')?.click()
  await settle()
  expect([input(root, 'name').value, lead(root)]).toEqual([before, '1 change discarded Undo'])
  expect(document.activeElement).toBe(button(root, 'Undo')!)
  await drawn()
  button(root, 'Undo')?.click()
  await settle()
  expect([input(root, 'name').value, lead(root)]).toEqual(['Something else', 'Changed: Name'])
})

test('Ctrl and S saves from inside a field', async () => {
  const root = await open()
  type(input(root, 'name'), 'Kranichhof')
  await settle(1)
  input(root, 'name').focus()
  const pressed = key(input(root, 'name'), 's', { ctrlKey: true })
  await settle()
  expect([pressed.defaultPrevented, stored().name]).toEqual([true, 'Kranichhof'])
})

test('leaving with unsaved edits asks in the page: stay, drop, or save and go', async () => {
  const root = await open()
  type(input(root, 'name'), 'Kranichhof')
  await settle(1)
  const dialog = () => root.querySelector('dialog')!
  const leave = async (answer: string): Promise<string> => {
    const gone = router.push('/orders')
    await settle()
    expect(dialog().open).toBe(true)
    expect(dialog().textContent).toContain('Not saved yet: Name.')
    button(dialog(), answer)?.click()
    await settle()
    await gone
    return router.currentRoute.value.path
  }
  expect(await leave('Keep editing')).toBe('/')
  expect(stored().name).not.toBe('Kranichhof')
  expect(await leave('Save and leave')).toBe('/orders')
  expect(stored().name).toBe('Kranichhof')
  await router.push('/')
  type(input(root, 'name'), 'Dropped')
  await settle(1)
  expect(await leave('Leave without saving')).toBe('/orders')
  expect(stored().name).toBe('Kranichhof')
})
