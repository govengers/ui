// Field, mounted: what the browser finds wrong is said in the Field and never in a bubble, at the
// moment it helps; label, hint, error and count reach the control.
import { describe, expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component, type VNodeChild } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Input from '../Input/Input.vue'
import RadioGroup from '../RadioGroup/RadioGroup.vue'
import Textarea from '../Textarea/Textarea.vue'
import { useRefusal } from './field'
import Field from './Field.vue'
import { validityText } from './validity'

const field = (props: Record<string, unknown>, control: () => VNodeChild): VNodeChild => h(Field as Component, props, { default: control })

/** A form with a name and an email that hold what is typed; `sent` counts what got through. */
function form(extra: () => VNodeChild[] = () => []) {
  const values = ref<Record<string, string>>({ name: '', email: '' })
  const errors = ref<Record<string, string>>({})
  const sent = ref(0)
  const input = (name: string, props: Record<string, unknown> = {}): VNodeChild => h(Input as Component, { ...props, name, modelValue: values.value[name], 'onUpdate:modelValue': (value: string) => (values.value[name] = value) })
  const view = mount(defineComponent(() => () => h('form', { onSubmit: (event: Event) => (event.preventDefault(), sent.value++) }, [
    field({ label: 'Name', hint: 'As on the contract.', required: true, error: errors.value['name'] }, () => input('name')),
    field({ label: 'Email', error: errors.value['email'] }, () => input('email', { type: 'email' })),
    ...extra(),
    h('button', { type: 'submit' }, 'Save'),
  ])))
  const control = (name: string): HTMLInputElement => view.root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  return {
    view, values, errors, sent, control,
    said: (name: string) => control(name).closest('.ui-field')!.querySelector('.ui-field__error')?.textContent ?? '',
    async type(name: string, value: string) {
      control(name).focus()
      control(name).value = value
      control(name).dispatchEvent(new Event('input', { bubbles: true }))
      await settle(1)
    },
    async leave(name: string) {
      control(name).dispatchEvent(new Event('change', { bubbles: true }))
      control(name).blur()
      await settle(1)
    },
    async send() {
      view.root.querySelector('form')!.requestSubmit()
      await settle(1)
    },
  }
}

describe('what the browser finds', () => {
  test('sending says it at every field, without a bubble, and the first one gets the focus', async () => {
    const { send, said, sent, control, type } = form()
    await type('email', 'ines@')
    control('email').blur()
    await send()
    expect([said('name'), said('email')]).toEqual(['Fill this in.', 'Write an email address like name@example.com.'])
    expect(document.activeElement === control('name')).toBe(true)
    expect(sent.value).toBe(0)
    const event = new Event('invalid', { cancelable: true })
    control('name').dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })
  test('leaving says it when the value was changed; passing through does not', async () => {
    const { control, leave, type, said } = form()
    control('name').focus()
    control('name').blur()
    await settle(1)
    expect(said('name')).toBe('')
    await type('email', 'ines@')
    expect(said('email')).toBe('')
    await leave('email')
    expect(said('email')).toBe('Write an email address like name@example.com.')
    expect(control('email').getAttribute('aria-invalid')).toBe('true')
  })
  test('a field in a dialog that is on its way out says nothing any more', async () => {
    const { control, leave, type, said, view } = form()
    const dialog = document.createElement('dialog')
    view.root.append(dialog)
    dialog.append(view.root.querySelector('form')!)
    await type('email', 'ines@')
    await leave('email')
    expect(said('email')).toBe('')
    dialog.setAttribute('open', '')
    await type('email', 'ines@k@')
    dialog.dataset['closing'] = ''
    await leave('email')
    expect(said('email')).toBe('')
    delete dialog.dataset['closing']
    await type('email', 'ines@')
    await leave('email')
    expect(said('email')).toBe('Write an email address like name@example.com.')
    expect(control('email').isConnected).toBe(true)
  })
  test('the sentence goes while typing, as soon as it is right, and none comes', async () => {
    const { leave, type, said, control } = form()
    await type('email', 'ines@')
    await leave('email')
    await type('email', 'ines@k')
    expect([said('email'), control('email').hasAttribute('aria-invalid')]).toEqual(['', false])
    await type('email', 'ines@')
    expect(said('email')).toBe('')
  })
  test('a sentence keeps up with what is typed: the same line, read out when they are done', async () => {
    const { send, type, said, control } = form()
    await type('name', 'Ines')
    await type('email', '')
    control('email').required = true
    await send()
    const line = (): HTMLElement => control('email').closest('.ui-field')!.querySelector('.ui-field__error')!
    const first = line()
    expect([said('email'), first.getAttribute('role')]).toEqual(['Fill this in.', 'alert'])
    await type('email', 'ines')
    expect([said('email'), line() === first, line().getAttribute('role')]).toEqual(['Write an email address like name@example.com.', true, null])
    control('email').dispatchEvent(new Event('change', { bubbles: true }))
    await settle(1)
    expect(line().getAttribute('role')).toBe('alert')
  })
  test('of several fields in a group only the wrong one is marked; an error of the page is about all of them', async () => {
    const error = ref<string>()
    const { root } = mount(defineComponent(() => () => h('form', [field({ label: 'Opening hours', group: true, error: error.value }, () => ['from', 'to'].map((name) => h(Input as Component, { name, 'aria-label': name, required: true, modelValue: name === 'from' ? '08:00' : '' })))])))
    const marked = (): string[] => [...root.querySelectorAll<HTMLInputElement>('input[aria-invalid]')].map((input) => input.name)
    root.querySelector('form')!.requestSubmit()
    await settle(1)
    expect(marked()).toEqual(['to'])
    error.value = 'Closes before it opens.'
    await settle(1)
    expect(marked()).toEqual(['from', 'to'])
  })
  test('too short says how much is missing', () => {
    const control = Object.assign(document.createElement('input'), { minLength: 12, value: 'kurz' })
    // jsdom knows tooShort only after somebody typed.
    Object.defineProperty(control, 'validity', { value: { tooShort: true } })
    const t = (key: string, named: Record<string, unknown> = {}): string => `${key} ${named['n']}`
    expect(validityText(control, t)).toBe('ui.fieldShortBy 8')
  })
  test('a value the page sets clears it too, and so does a reset', async () => {
    const { send, said, values, view } = form()
    await send()
    values.value = { name: 'Ines', email: '' }
    await settle(1)
    expect(said('name')).toBe('')
    values.value = { name: '', email: '' }
    await settle(1)
    await send()
    expect(said('name')).toBe('Fill this in.')
    view.root.querySelector('form')!.reset()
    await settle(1)
    expect(said('name')).toBe('')
  })
  test('a line comes only after the press that left the field has landed', async () => {
    const { type, leave, said } = form()
    await type('email', 'ines@')
    window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3 }))
    await leave('email')
    expect(said('email')).toBe('')
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3 }))
    await settle(1)
    expect(said('email')).toBe('Write an email address like name@example.com.')
  })
  test('a finger is up before the focus goes: the line waits for the click', async () => {
    const { type, leave, said, view } = form()
    await type('email', 'ines@')
    window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 4, pointerType: 'touch' }))
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 4, pointerType: 'touch' }))
    await settle(1)
    await leave('email')
    expect(said('email')).toBe('')
    view.root.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await settle(1)
    expect(said('email')).toBe('Write an email address like name@example.com.')
  })
  test('it comes into sight, and what has the focus by then stays there; whoever has scrolled on is not pulled back', async () => {
    const { type, leave, said, control } = form()
    const seen: string[] = []
    const own = HTMLElement.prototype.scrollIntoView
    HTMLElement.prototype.scrollIntoView = function () { seen.push(this.textContent || this.getAttribute('name')!) }
    try {
      const at = (top: number) => { control('email').getBoundingClientRect = () => ({ top, bottom: top + 40 }) as DOMRect }
      await type('email', 'ines@')
      at(-400)
      control('name').focus()
      await settle(1)
      expect([said('email') !== '', seen]).toEqual([true, []])
      await type('email', 'ines')
      at(400)
      await leave('email')
      expect(seen).toContain(said('email'))
    } finally { HTMLElement.prototype.scrollIntoView = own }
  })
  test('a group of radios is told once', async () => {
    const { send, said, type } = form(() => [field({ label: 'Delivery', group: true, required: true }, () => h(RadioGroup as Component, { name: 'delivery', options: [{ value: 'post', label: 'By post' }, { value: 'pickup', label: 'Pick up' }] }))])
    await type('name', 'Ines')
    await send()
    expect(said('delivery')).toBe('Choose one of these.')
  })
})

describe('what the page or the server says', () => {
  test('stands before what the browser finds, in words for a person', async () => {
    const { errors, said, send } = form()
    await send()
    errors.value = { name: 'must have at most 40 characters' }
    await settle(1)
    expect(said('name')).toBe('At most 40 characters.')
    errors.value = { name: 'Kontor Nord is a customer already.' }
    await settle(1)
    expect(said('name')).toBe('Kontor Nord is a customer already.')
  })
  test('the hint stays, and both describe the control', async () => {
    const { errors, control, view } = form()
    errors.value = { name: 'already exists' }
    await settle(1)
    const texts = control('name').getAttribute('aria-describedby')!.split(' ').map((id) => view.root.ownerDocument.getElementById(id)?.textContent)
    expect(texts).toEqual(['This is taken already. Use another one.', 'As on the contract.'])
  })
  test('the same sentence again is the same line: nothing moves or is read out twice', async () => {
    const { errors, view } = form()
    errors.value = { name: 'already exists' }
    await settle(1)
    const line = view.root.querySelector('.ui-field__error')
    errors.value = { name: 'already exists', email: '' }
    await settle(1)
    expect(view.root.querySelector('.ui-field__error') === line).toBe(true)
  })
})

describe('a value that is not refused', () => {
  test('can have a warning or a confirmation: both describe the control, neither makes it wrong, an error goes first', async () => {
    const said = ref<Record<string, string>>({ warning: 'This number was used on 12 November.', success: 'Confirmed.' })
    const { root } = mount(defineComponent(() => () => field({ label: 'Bill number', ...said.value }, () => h(Input as Component, { name: 'bill' }))))
    const input = root.querySelector('input')!
    const line = () => {
      const shown = document.getElementById(input.getAttribute('aria-describedby') ?? '')
      return [shown?.textContent, shown?.dataset['tone'], shown?.getAttribute('role'), input.getAttribute('aria-invalid')]
    }
    expect(line()).toEqual(['This number was used on 12 November.', 'warning', 'status', null])
    said.value = { success: 'Confirmed.' }
    await settle(1)
    expect(line()).toEqual(['Confirmed.', 'success', 'status', null])
    said.value = { success: 'Confirmed.', error: 'already exists' }
    await settle(1)
    expect(line()).toEqual(['This is taken already. Use another one.', undefined, 'alert', 'true'])
    expect(root.querySelectorAll('.ui-field p').length).toBe(1)
  })
})

describe('the label', () => {
  test('stands beside the control, for a group too: a legend stands in no grid, so a role says the same', () => {
    const { root } = mount(defineComponent(() => () => [field({ label: 'Company', row: true }, () => h('input')), field({ label: 'Channels', row: true, group: true }, () => h('span'))]))
    const [, group] = root.querySelectorAll<HTMLElement>('.ui-field')
    expect([...root.querySelectorAll<HTMLElement>('.ui-field')].map((each) => each.dataset['row'])).toEqual(['true', 'true'])
    expect([group!.tagName, group!.getAttribute('role'), root.querySelector(`#${group!.getAttribute('aria-labelledby')}`)!.textContent]).toEqual(['DIV', 'group', 'Channels'])
  })
  test('names the control and says what is needed and what is not', () => {
    const { root } = mount(defineComponent(() => () => [
      field({ label: 'Phone', optional: true }, () => h(Input as Component, { name: 'phone' })),
      field({ label: 'Search', hideLabel: true }, () => h(Input as Component, { name: 'q' })),
      field({ label: 'Channels', group: true, required: true }, () => h('span')),
    ]))
    const [phone, search, channels] = root.querySelectorAll('.ui-field')
    expect((phone!.querySelector('input') as HTMLInputElement).labels![0]!.textContent).toBe('Phoneoptional')
    expect(search!.querySelector('label')!.className).toContain('ui-visually-hidden')
    expect(channels!.querySelector('legend .ui-visually-hidden')!.textContent).toBe('required')
  })
  test('what stands beside it comes after the control for the Tab key', () => {
    const { root } = mount(Field as Component, () => ({ label: 'Password' }), { default: () => h(Input as Component, { type: 'password', name: 'password' }), aside: () => h('a', { href: '#' }, 'Forgot password?') } as never)
    const stops = [...root.querySelectorAll('input, a')].map((element) => element.localName)
    expect(stops).toEqual(['input', 'a'])
  })
})

describe('a limit', () => {
  test('is counted, nothing is cut off, and sending says how much is too much', async () => {
    const text = ref('Gate 3')
    const { root } = mount(defineComponent(() => () => h('form', [field({ label: 'Note' }, () => h(Textarea as Component, { name: 'note', limit: 10, modelValue: text.value, 'onUpdate:modelValue': (value: string) => (text.value = value) }))])))
    await settle(1)
    const count = (): string => root.querySelector('.ui-field__room')!.textContent!
    expect(count()).toBe('6 of 10')
    const area = root.querySelector('textarea')!
    expect(area.hasAttribute('maxlength')).toBe(false)
    area.value = 'Gate 3 is shut'
    area.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    expect([count(), text.value, area.validity.valid]).toEqual(['4 characters too many.14 of 10', 'Gate 3 is shut', false])
    expect(document.getElementById(area.getAttribute('aria-describedby')!)!.textContent).toBe('At most 10 characters. 4 characters too many.')
    root.querySelector('form')!.requestSubmit()
    await settle(1)
    const line = root.querySelector('.ui-field__error')!
    expect([line.textContent, count()]).toEqual(['4 characters too many.', '14 of 10'])
    area.value = 'Gate 3 is sh'
    area.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    expect([line.textContent, line.isConnected]).toEqual(['2 characters too many.', true])
    text.value = 'Gate 3 🚚'
    await settle(1)
    expect([count(), area.validity.valid, root.querySelector('.ui-field__error') === null]).toEqual(['8 of 10', true, true])
  })
  test('that is kept again takes nothing back that the page has against the same text', async () => {
    const text = ref('DE1')
    const Vat = defineComponent(() => {
      const input = ref<{ input: HTMLInputElement | null } | null>(null)
      useRefusal(() => input.value?.input, () => (/^DE\d{9}$/.test(text.value) ? undefined : 'Nine digits after DE.'))
      return () => h('form', [field({ label: 'VAT number' }, () => h(Input as Component, { ref: input, name: 'vat', limit: 11, modelValue: text.value, 'onUpdate:modelValue': (value: string) => (text.value = value) }))])
    })
    const { root } = mount(Vat)
    await settle(1)
    const input = root.querySelector('input')!
    const put = async (value: string): Promise<string> => {
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await settle(1)
      return input.validationMessage
    }
    expect(input.validationMessage).toBe('Nine digits after DE.')
    expect(await put('DE1234567890')).toBe('Nine digits after DE.')
    expect(await put('DE12345678')).toBe('Nine digits after DE.')
    expect(await put('DE123456789')).toBe('')
  })
})

test('a rule of the page reaches a control that comes later, in a form that opens', async () => {
  const open = ref(false)
  const { root } = mount(defineComponent(() => {
    const input = ref<{ input: HTMLInputElement | null } | null>(null)
    useRefusal(() => input.value?.input, () => 'Nine digits after DE.')
    return () => h('form', open.value ? [field({ label: 'VAT number' }, () => h(Input as Component, { ref: input, name: 'vat', modelValue: 'DE1' }))] : [])
  }))
  for (const _ of [1, 2]) {
    open.value = true
    await settle(1)
    expect(root.querySelector('input')!.validationMessage).toBe('Nine digits after DE.')
    open.value = false
    await settle(1)
  }
})

test('only the field with the focus is read out after sending, the others when somebody leaves them', async () => {
  const { send, control, leave, view, type } = form()
  await type('email', 'ines@')
  await send()
  const roles = (): (string | null)[] => [...view.root.querySelectorAll('.ui-field__error')].map((line) => line.getAttribute('role'))
  expect(roles()).toEqual(['alert', null])
  control('email').focus()
  await leave('email')
  expect(roles()).toEqual(['alert', 'alert'])
})

test('three spaces are nothing where something is needed, and three characters in a password', async () => {
  const { control, type, send, said, sent } = form(() => [field({ label: 'Reason', required: true }, () => h(Textarea as Component, { name: 'reason', modelValue: '   ' })), field({ label: 'Password', required: true }, () => h(Input as Component, { name: 'password', type: 'password', modelValue: '   ' }))])
  await type('name', '  ')
  await send()
  expect([said('name'), said('email'), said('reason'), said('password'), sent.value]).toEqual(['Fill this in.', '', 'Fill this in.', '', 0])
  await type('name', 'Ines')
  expect([said('name'), control('name').validity.valid]).toEqual(['', true])
})
