// act against the collection's own controls: a value is there afterwards, or somebody says why not.
import { expect, test } from 'bun:test'
import { defineComponent, h, reactive } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Checkbox from '../Checkbox/Checkbox.vue'
import Combobox from '../Combobox/Combobox.vue'
import DateField from '../DateField/DateField.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import RadioGroup from '../RadioGroup/RadioGroup.vue'
import Select from '../Select/Select.vue'
import Switch from '../Switch/Switch.vue'
import Textarea from '../Textarea/Textarea.vue'
import TokenField from '../TokenField/TokenField.vue'
import ValuePicker from '../ValuePicker/ValuePicker.vue'
import { answerTo } from './answer'
import { refusalText } from './refusal'
import { controlOf, nameOf } from './control'
import { blocked, fill, press, spelled, strike } from './act'
import { came, resolveTarget } from './types'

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
      h(Field, { label: 'Customer since' }, () => h(DateField, bind('since'))),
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

test('letters are spelled in what is typed, a date too; a list and a tick take their value at once', () => {
  const { at } = form()
  expect(['name', 'note', 'since', 'terms', 'statement', 'country'].map(field => spelled(at(field)))).toEqual([true, true, true, false, false, true])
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

test('a picker: its list is opened, the value chosen and the list closed again', async () => {
  const model = reactive({ state: 'open' as unknown, owners: ['bo-li'] as unknown })
  mount(defineComponent(() => () => [
    h(ValuePicker, { name: 'state', label: 'State', modelValue: model.state as string, options: options('Open', 'In progress', 'Done'), 'onUpdate:modelValue': (value: unknown) => { model.state = value } }),
    h(ValuePicker, { name: 'owners', label: 'Owners', modelValue: model.owners as string[], options: options('Bo Li', 'Ina Berg'), 'onUpdate:modelValue': (value: unknown) => { model.owners = value } }),
  ]))
  const at = (field: string) => resolveTarget({ field })!
  expect(blocked(at('state'), true)).toBeUndefined()
  expect(await fill(at('state'), 'In progress')).toBeUndefined()
  expect(model.state).toBe('in-progress')
  // One more of several; the one that is chosen already stays chosen.
  expect([await fill(at('owners'), 'Ina Berg'), await fill(at('owners'), 'Bo Li')]).toEqual([undefined, undefined])
  expect(model.owners).toEqual(['bo-li', 'ina-berg'])
  expect(await fill(at('state'), 'Parked')).toEqual({ why: 'option', name: 'State', value: 'Parked' })
  expect(['state', 'owners'].map(field => at(field).getAttribute('aria-expanded'))).toEqual(['false', 'false'])
}, 8000)

/** A form whose button is busy for `ms` and then says what the server said. */
function slowForm(ms: number, refused?: string) {
  document.body.innerHTML = '<p role="alert">Old news</p><form novalidate><button>Pay</button></form>'
  const [form, button] = [document.querySelector('form')!, document.querySelector('button')!]
  form.addEventListener('submit', event => {
    event.preventDefault()
    button.setAttribute('aria-busy', 'true')
    setTimeout(() => {
      button.removeAttribute('aria-busy')
      if (refused) form.insertAdjacentHTML('beforeend', `<p role="alert">${refused}</p>`)
    }, ms)
  })
  return button
}

test('press: it is over when the page has answered, and what the server refused was not done', async () => {
  const began = performance.now()
  expect(await press(slowForm(250))).toBeUndefined()
  expect(performance.now() - began).toBeGreaterThan(250)
  const button = slowForm(120, 'The year is closed.')
  const no = { why: 'invalid' as const, name: 'Pay', hint: 'The year is closed.', beside: true }
  expect(await press(button)).toEqual(no)
  // The form takes its sentence away when it is sent again; the same one once more is the same answer.
  document.querySelector('form')!.addEventListener('submit', () => document.querySelector('form [role="alert"]')?.remove(), true)
  expect(await press(button)).toEqual(no)
})

test('press: a button that was taken out of use since it was found is not pressed, and that is no success', async () => {
  document.body.innerHTML = '<button disabled>Pay</button><button aria-disabled="true">Send</button>'
  for (const button of document.querySelectorAll('button')) expect(await press(button)).toEqual({ why: 'disabled', name: button.textContent! })
})

test('press: what goes wrong in another part of the page is not the answer to this press', async () => {
  document.body.innerHTML = '<section id="mail"></section><section><button type="button">Save</button><div id="own"></div></section>'
  const button = document.querySelector('button')!
  const says = (where: string) => { document.querySelector(where)!.innerHTML = '<p role="alert">The connection is gone.</p>' }
  button.onclick = () => says('#mail')
  expect(await press(button)).toBeUndefined()
  button.onclick = () => says('#own')
  expect(await press(button)).toEqual({ why: 'invalid', name: 'Save', hint: 'The connection is gone.', beside: false })
})

test('press: a refusal that stands from the last time and still stands is one again; a Toast of the last time is not', async () => {
  for (const [toast, again] of [['', true], [' class="ui-toast"', false]] as const) {
    document.body.innerHTML = `<button type="button">Save</button><div${toast} id="said"></div>`
    const button = document.querySelector('button')!
    button.onclick = () => { document.querySelector('#said')!.innerHTML ||= '<p role="alert">The year is closed.</p>' }
    const no = { why: 'invalid' as const, name: 'Save', hint: 'The year is closed.', beside: false }
    expect(await press(button)).toEqual(no)
    expect(await press(button)).toEqual(again ? no : undefined)
  }
})

test('fill: a field that does not let itself be emptied says so', async () => {
  document.body.innerHTML = '<label>Name <input value="Smith"></label>'
  const input = document.querySelector('input')!
  input.addEventListener('change', () => { input.value = 'Smith' })
  const refusal = await fill(input, '')
  expect(refusal).toEqual({ why: 'unchanged', name: 'Name', value: '' })
  expect(refusalText(refusal!, (key) => key)).toBe('ui.planNotEmptied')
})

test('fill: a list of values that the page sets back was not chosen', async () => {
  document.body.innerHTML = '<label>Country <select><option>Germany</option><option>France</option></select></label>'
  const select = document.querySelector('select')!
  select.addEventListener('change', () => { select.value = 'Germany' })
  expect(await fill(select, 'France')).toEqual({ why: 'unchanged', name: 'Country', value: 'France' })
})

test('answerTo: the same for a press of the person; the button may go with its dialog', async () => {
  const button = slowForm(120)
  const answer = answerTo(button)
  button.click()
  setTimeout(() => button.remove(), 60)
  expect(await answer()).toBeUndefined()
})

test('press: the button has the focus, as under a finger', async () => {
  document.body.innerHTML = '<button id="open" type="button">New</button>'
  const open = document.getElementById('open')!
  let held: Element | null = null
  open.addEventListener('click', () => { held = document.activeElement })
  await press(open)
  expect(held === open).toBe(true)
})

test('keys go to the control in the target, then to what holds the focus, and to a page as it is; nothing that comes of them is said', async () => {
  const heard: string[] = []
  document.body.innerHTML = '<main data-page="board"><p id="card"><button id="a">Card</button></p><button id="b">Later</button><i id="there" hidden></i></main>'
  const by = (id: string) => document.getElementById(id)!
  document.querySelector('main')!.addEventListener('keydown', ({ target, key, shiftKey, ctrlKey, metaKey }) => {
    heard.push(`${(target as HTMLElement).id || 'page'} ${shiftKey ? 'shift ' : ''}${ctrlKey || metaKey ? 'mod ' : ''}${key}`)
    if (key === 'ArrowRight') by('b').focus()
    if (key === 'z') by('there').hidden = false
  })
  by('b').addEventListener('click', () => heard.push('pressed'))
  const until = { selector: '#there:not([hidden])' }
  expect(await strike(by('card'), ['Space', 'Shift+ArrowRight', 'Enter'], until, () => true, 0)).toEqual({ why: 'still', name: 'Card' })
  expect(heard).toEqual(['a  ', 'a shift ArrowRight', 'b Enter', 'pressed'])
  heard.length = 0
  ;(document.activeElement as HTMLElement).blur()
  expect(await strike(document.querySelector('main')!, ['Mod+z'], until, () => true, 0)).toBeUndefined()
  expect(heard).toEqual(['page mod z'])
  // Three presses are asked for and somebody has made two of them: the third is the last.
  heard.length = 0
  by('there').hidden = true
  by('b').addEventListener('click', () => { if (heard.filter((each) => each === 'pressed').length === 3) by('there').hidden = false })
  by('b').click()
  by('b').click()
  expect(await strike(by('b'), ['Enter', 'Enter', 'Enter'], until, () => true, 0)).toBeUndefined()
  expect(heard).toEqual(['pressed', 'pressed', 'b Enter', 'pressed'])
  // What is in the hand still is not there yet.
  by('a').dataset['lifted'] = 'keyboard'
  expect(came(until)).toBe(false)
  document.body.replaceChildren()
})

test('a box that its own button covers is pressed where a finger hits it; a row with a button at its end is pressed itself', async () => {
  const pressed: string[] = []
  const on = (name: string) => ({ onClick: () => pressed.push(name) })
  mount(defineComponent(() => () => [
    h('div', { 'data-key': 'plan' }, h('button', on('plan'), 'plan.pdf')),
    h('div', { 'data-key': 'order', ...on('order') }, [h('span', 'SO-10532'), h('button', { onClick: (event: Event) => { event.stopPropagation(); pressed.push('more') } }, 'More')]),
  ]))
  const at = (key: string): HTMLElement => document.querySelector<HTMLElement>(`[data-key="${key}"]`)!
  const under = document.elementFromPoint
  try {
    document.elementFromPoint = () => at('plan').querySelector('button')
    await press(at('plan'))
    document.elementFromPoint = () => at('order').querySelector('span')
    await press(at('order'))
  } finally {
    document.elementFromPoint = under
  }
  expect(pressed).toEqual(['plan', 'order'])
})

test('keys begin where the thing was: put elsewhere, Undo brings it back first, and with nothing to take back none is pressed', async () => {
  document.body.innerHTML = '<ul id="doing"><li tabindex="0">Card</li></ul><ul id="review"></ul><ul id="done"></ul>'
  const card = document.querySelector<HTMLElement>('li')!
  const put = (id: string): void => document.getElementById(id)!.append(card)
  let heard: string[] = []
  let before: string[] = []
  const hear = (event: KeyboardEvent): void => {
    const last = event.key === 'z' ? before.pop() : undefined
    heard.push(event.key)
    if (event.key === 'ArrowRight') put(card.parentElement!.nextElementSibling!.id)
    if (last === undefined) return
    event.preventDefault()
    put(last)
  }
  document.addEventListener('keydown', hear)
  const go = async (): Promise<unknown[]> => {
    heard = []
    const refusal = await strike(card, ['ArrowRight'], { selector: '#review li' }, () => true, 0, { selector: '#doing li' })
    return [refusal, card.parentElement!.id, heard]
  }
  try {
    expect(await go()).toEqual([undefined, 'review', ['ArrowRight']])
    put('done')
    before = ['doing']
    expect(await go()).toEqual([undefined, 'review', ['z', 'ArrowRight']])
    put('done')
    expect(await go()).toEqual([{ why: 'still', name: 'Card' }, 'done', ['z']])
  } finally {
    document.removeEventListener('keydown', hear)
  }
})
