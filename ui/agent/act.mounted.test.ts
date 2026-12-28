// act against the collection's own controls: a value is there afterwards, or somebody says why not.
import { expect, test } from 'bun:test'
import { defineComponent, h, reactive } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Checkbox from '../Checkbox/Checkbox.vue'
import Combobox from '../Combobox/Combobox.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import RadioGroup from '../RadioGroup/RadioGroup.vue'
import Select from '../Select/Select.vue'
import Switch from '../Switch/Switch.vue'
import Textarea from '../Textarea/Textarea.vue'
import TokenField from '../TokenField/TokenField.vue'
import { blocked, controlOf, fill, nameOf, press, spelled } from './act'
import { resolveTarget } from './types'

const customer = () => reactive({ name: '', note: '', terms: null as string | null, statement: false, reminders: true, channel: 'letter', country: null as string | null, since: '' })
type Customer = ReturnType<typeof customer>
const options = (...labels: string[]) => labels.map(label => ({ value: label.toLowerCase().replaceAll(' ', '-'), label }))

const Form = defineComponent({
  props: { model: { type: Object, required: true } },
  setup({ model }) {
    const own = model as Customer
    const bind = (key: keyof Customer) => ({ name: key, modelValue: own[key] as never, 'onUpdate:modelValue': (value: unknown) => { (own as Record<string, unknown>)[key] = value } })
    return () => h('form', { novalidate: true, onSubmit: (event: Event) => event.preventDefault() }, [
      h(Field, { label: 'Name', required: true, error: own.name === 'bad' ? 'Too short.' : undefined }, () => h(Input, bind('name'))),
      h(Field, { label: 'Note' }, () => h(Textarea, bind('note'))),
      h(Field, { label: 'Customer since' }, () => h(Input, { ...bind('since'), type: 'date' })),
      h(Field, { label: 'Terms of payment' }, () => h(Select, { ...bind('terms'), options: options('14 days', '30 days'), placeholder: 'Choose' })),
      h(Checkbox, { ...bind('statement'), label: 'One invoice a month' }),
      h(Switch, { ...bind('reminders'), label: 'Reminders' }),
      h(Field, { label: 'Channel', group: true }, () => h(RadioGroup, { ...bind('channel'), options: options('Letter', 'Email') })),
      h(Field, { label: 'Country' }, () => h(Combobox, { ...bind('country'), options: options('Germany', 'Netherlands', 'Niger', 'Nigeria') })),
      h('button', { 'data-action': 'save' }, 'Create customer'),
    ])
  },
})

function form() {
  const model = customer()
  mount(Form, () => ({ model }))
  const at = (field: string) => resolveTarget({ field })!
  return { model, at }
}

test('every control takes its value, by value or by the word a person reads', async () => {
  const { model, at } = form()
  const answers = [
    await fill(at('name'), 'Hartwig Metallbau'), await fill(at('note'), 'Yard gate'), await fill(at('since'), '2026-12-28'),
    await fill(at('terms'), '30 days'), await fill(at('statement'), 'true'), await fill(at('reminders'), 'off'),
    await fill(at('channel'), 'Email'), await fill(at('country'), 'Niger'),
  ]
  expect(answers).toEqual(Array(8).fill(undefined))
  expect(model).toEqual({ name: 'Hartwig Metallbau', note: 'Yard gate', since: '2026-12-28', terms: '30-days', statement: true, reminders: false, channel: 'email', country: 'niger' })
  // A second time nothing flips back.
  expect(await fill(at('statement'), 'yes')).toBeUndefined()
  expect(model.statement).toBe(true)
})

test('what a control does not know it refuses, and keeps what it had', async () => {
  const { model, at } = form()
  await fill(at('terms'), '14 days')
  expect(await fill(at('terms'), '90 days')).toEqual({ why: 'option', name: 'Terms of payment', value: '90 days' })
  expect(await fill(at('channel'), 'Pigeon')).toEqual({ why: 'option', name: 'Channel', value: 'Pigeon' })
  expect(await fill(at('country'), 'Atlantis')).toEqual({ why: 'option', name: 'Country', value: 'Atlantis' })
  expect(model).toMatchObject({ terms: '14-days', channel: 'letter', country: null })
  // Nothing of it stays behind for the person to clear away.
  expect((at('country') as HTMLInputElement).value).toBe('')
}, 8000)

test('a field for several takes one more with each value, and refuses what it does not know', async () => {
  const model = reactive({ to: [] as unknown[] })
  mount(defineComponent(() => () => h(Field, { label: 'Send to' }, () => h(TokenField, { name: 'to', modelValue: model.to as string[], options: options('Bo Li', 'Ina Berg', 'Ina Bergmann'), 'onUpdate:modelValue': (value: unknown[]) => { model.to = value } }))))
  const at = () => resolveTarget({ field: 'to' })!
  expect([await fill(at(), 'Bo Li'), await fill(at(), 'Ina Berg')]).toEqual([undefined, undefined])
  expect(await fill(at(), 'Nobody')).toEqual({ why: 'option', name: 'Send to', value: 'Nobody' })
  expect(model.to).toEqual(['bo-li', 'ina-berg'])
}, 8000)

test('letters are spelled in texts only; a date, a list and a tick take their value at once', () => {
  const { at } = form()
  expect(['name', 'note', 'since', 'terms', 'statement', 'country'].map(field => spelled(at(field)))).toEqual([true, true, false, false, false, true])
})

test('blocked: disabled for a press and a value, the rest for a value only', () => {
  document.body.innerHTML = `<fieldset disabled><button id="a">Send</button></fieldset><label>Total <input id="b" readonly></label><label>Receipt <input id="c" type="file"></label><button id="d" aria-disabled="true">Pay</button><p id="e">Text</p>`
  const why = (id: string, typing: boolean) => blocked(document.getElementById(id)!, typing)?.why
  expect(['a', 'b', 'c', 'd', 'e'].map(id => why(id, false))).toEqual(['disabled', undefined, undefined, 'disabled', undefined])
  expect(['a', 'b', 'c', 'd', 'e'].map(id => why(id, true))).toEqual(['disabled', 'readOnly', 'unsupported', 'disabled', 'unsupported'])
})

test('press: a form that does not let it through says which field and why', async () => {
  const { at } = form()
  await fill(at('name'), 'bad')
  const save = resolveTarget({ action: 'save' })!
  expect(await press(save)).toEqual({ why: 'invalid', name: 'Name', hint: 'Too short.' })
  await fill(at('name'), 'Hartwig')
  await settle()
  expect(await press(save)).toBeUndefined()
})

test('press: a form checked by the browser is asked before, so that no bubble covers the page', async () => {
  document.body.innerHTML = '<form><label>Reason <input name="reason" required></label><button>Send</button></form>'
  let sent = 0
  document.querySelector('form')!.addEventListener('submit', event => { event.preventDefault(); sent += 1 })
  const button = document.querySelector('button')!
  expect(await press(button)).toMatchObject({ why: 'invalid', name: 'Reason' })
  await fill(document.querySelector('input')!, 'Closed for the winter')
  expect(await press(button)).toBeUndefined()
  expect(sent).toBe(1)
})

test('a list of commands is not a list of values: filling its field runs nothing', async () => {
  document.body.innerHTML = '<input role="combobox" aria-controls="l" name="palette"><ul id="l" role="listbox"><li role="option" data-action="deleteCustomer">Delete</li></ul>'
  let ran = 0
  document.querySelector('li')!.addEventListener('click', () => { ran += 1 })
  expect(await fill(document.querySelector('input')!, 'Delete')).toBeUndefined()
  expect(ran).toBe(0)
})

test('controlOf and nameOf: what a person takes for the control, by the words they read', () => {
  document.body.innerHTML = `<label id="l" for="i">Name *</label><input id="i"><div id="w"><input aria-label="Search orders"></div><button id="b"> <span id="s">Pay  now</span></button>`
  const at = (id: string) => document.getElementById(id)!
  expect(controlOf(at('l'))).toBe(at('i'))
  expect(controlOf(at('s'))).toBe(at('b'))
  expect(['i', 'w', 'b'].map(id => nameOf(controlOf(at(id))))).toEqual(['Name', 'Search orders', 'Pay now'])
})
