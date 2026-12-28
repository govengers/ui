// DescriptionList mounted: what is missing is said, 0 is not missing, a value is changed in its place
// and stays open with a sentence when that was refused.
import { expect, test } from 'bun:test'
import { h, reactive, ref } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import DescriptionList, { type Description } from './DescriptionList.vue'

function show(items: () => Description[], props: Record<string, unknown> = {}, slots: Record<string, (scope: never) => unknown> = {}) {
  const { root } = mount(DescriptionList, () => ({ items: items(), ...props }), slots)
  const value = (nth = 0) => root.querySelectorAll('dd')[nth]!
  const press = async (name: string) => { root.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!.click(); await settle() }
  const field = () => root.querySelector<HTMLInputElement>('input, textarea')
  const type = async (text: string) => { const input = field()!; input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); await settle() }
  const send = async () => { root.querySelector('form')!.requestSubmit(); await settle() }
  return { root, value, press, field, type, send }
}

/** A record and a server that saves it. */
function customer(refuse?: () => unknown) {
  const record = reactive<Record<string, string>>({ phone: '142', limit: '5000' })
  const saved: string[] = []
  const save = async (name: string, value: string) => {
    saved.push(`${name}=${value}`)
    const failure = refuse?.()
    if (failure) throw failure
    record[name] = value
  }
  const items = (): Description[] => [
    { key: 'phone', label: 'Phone', value: record['phone'], edit: true },
    { key: 'limit', label: 'Limit', value: `€${record['limit']}`, edit: { value: record['limit'], required: true } },
  ]
  return { record, saved, save, items }
}

test('a missing value is said in words, 0 is a value', () => {
  const { value } = show(() => [{ key: 'a', label: 'A' }, { key: 'b', label: 'B', value: '', empty: 'No certificate yet' }, { key: 'c', label: 'C', value: 0 }])
  expect([value(0), value(1), value(2)].map((each) => each.textContent)).toEqual(['Not set', 'No certificate yet', '0'])
})

test('a slot stands in for a value, not for a missing one', () => {
  const badge = { 'value-state': () => h('b', 'Waiting') }
  expect(show(() => [{ key: 'state', label: 'State', value: 'waiting' }], {}, badge).value().textContent).toBe('Waiting')
  expect(show(() => [{ key: 'state', label: 'State' }], {}, badge).value().textContent).toBe('Not set')
  // That it is there is said without the function of the slot.
  expect(show(() => [{ key: 'state', label: 'State', value: 'waiting' }], {}, badge).value().querySelector('[data-own]')?.getAttribute('data-own')).toBe('true')
})

test('an address goes on in the next line after the @ or before a dot, and reads as one', () => {
  const view = mount({ render: () => h(DescriptionList, { items: [{ key: 'mail', label: 'E-mail', value: 'dispatch@field-works.example', href: 'mailto:dispatch@field-works.example' }] }) })
  const link = view.root.querySelector('a')!
  expect([link.textContent, link.innerHTML.match(/[^>]*<wbr>[^<]*/g)]).toEqual(['dispatch@field-works.example', ['dispatch@<wbr>field-works', '<wbr>.example']])
})

test('while loading only what is not known yet is a bar', () => {
  const { root, value } = show(() => [{ key: 'a', label: 'A' }, { key: 'b', label: 'B', value: 'known' }], { loading: true })
  expect(root.querySelector('dl')!.getAttribute('aria-busy')).toBe('true')
  expect(value(0).querySelector('.ui-skeleton')).not.toBeNull()
  expect(value(1).textContent).toBe('known')
})

test('copy and change are buttons with a name, and only where there is something to do', () => {
  const { root } = show(() => [{ key: 'iban', label: 'IBAN', value: 'DE89 3704', copy: true }, { key: 'vat', label: 'VAT', copy: true }, { key: 'phone', label: 'Phone', value: '1', edit: true }])
  expect([...root.querySelectorAll('button')].map((button) => button.getAttribute('aria-label'))).toEqual(['Copy IBAN'])
})

test('Enter saves, the value is the new one and the pencil has the focus', async () => {
  const { items, save, saved } = customer()
  const { value, press, field, type, send } = show(items, { save })
  await press('Change Phone')
  expect(document.activeElement).toBe(field())
  await type('143'); await send(); await settle()
  expect(saved).toEqual(['phone=143'])
  expect(field()).toBeNull()
  expect(value().textContent).toContain('143')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Change Phone')
})

test('Escape puts back, and nothing changed is nothing saved', async () => {
  const { items, save, saved } = customer()
  const { value, press, field, type, send } = show(items, { save })
  await press('Change Phone'); await type('9'); key(field()!, 'Escape'); await settle()
  expect(field()).toBeNull()
  await press('Change Phone'); await send()
  expect(field()).toBeNull()
  expect(value().textContent).toContain('142')
  expect(saved).toEqual([])
})

test('the field holds the bare value, leaving it saves', async () => {
  const { items, save, saved, record } = customer()
  const { press, field, type } = show(items, { save })
  await press('Change Limit')
  expect(field()!.value).toBe('5000')
  await type('6000'); field()!.blur(); await settle()
  expect(saved).toEqual(['limit=6000'])
  expect(record['limit']).toBe('6000')
})

test('refused, it stays open with what was typed and says why; emptied, it is not sent', async () => {
  const { items, save, saved } = customer(() => Object.assign(new Error('no'), { status: 422, code: 'invalid', fields: { limit: 'Whole euros, without a sign.' } }))
  const { root, press, field, type, send } = show(items, { save })
  await press('Change Limit'); await type('6000 €'); await send()
  expect(field()!.value).toBe('6000 €')
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('Whole euros, without a sign.')
  field()!.blur(); await settle()
  expect(saved).toHaveLength(1)
  await type(''); await send()
  expect(saved).toHaveLength(1)
  expect(field()).not.toBeNull()
})

test('one of a few is taken from a list, stands there at once and comes back when it was refused', async () => {
  let answer: { resolve: () => void; reject: (failure: unknown) => void } | undefined
  const terms = reactive({ value: '14' })
  const sent: string[] = []
  const save = (_: string, value: string) => new Promise<void>((resolve, reject) => { sent.push(value); answer = { resolve: () => { terms.value = value; resolve() }, reject } })
  const options = [{ value: 14, label: '14 days net' }, { value: 30, label: '30 days net' }]
  const { root, value } = show(() => [{ key: 'terms', label: 'Payment', value: options.find((option) => String(option.value) === terms.value)?.label, edit: { value: terms.value, options, required: true } }], { save })
  const take = async (words: string) => {
    root.querySelector<HTMLButtonElement>('button[name="terms"]')!.click(); await settle()
    const row = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => option.textContent?.includes(words))!
    row.click(); await settle()
  }
  const shown = () => root.querySelector('button[name="terms"]')!.getAttribute('aria-label')
  await take('30 days')
  expect([sent, shown()]).toEqual([['30'], 'Payment: 30 days net'])
  answer!.resolve(); await settle()
  await take('14 days')
  answer!.reject(Object.assign(new Error('no'), { status: 422, code: 'invalid', fields: { terms: 'Not for this customer.' } })); await settle()
  expect(shown()).toBe('Payment: 30 days net')
  expect(value().querySelector('[role="alert"]')?.textContent).toBe('Not for this customer.')
})

test('what is taken while the last choice is on its way counts, also when that one is refused', async () => {
  const terms = ref('14')
  const sent: string[] = []
  const answers: ((ok: boolean) => void)[] = []
  const save = (_: string, value: string) => new Promise<void>((resolve, reject) => {
    sent.push(value)
    answers.push((ok) => { if (ok) { terms.value = value; resolve() } else reject(Object.assign(new Error('no'), { status: 422, code: 'invalid', fields: { terms: 'Not for this customer.' } })) })
  })
  const options = [{ value: 14, label: '14 days net' }, { value: 30, label: '30 days net' }, { value: 60, label: '60 days net' }]
  const { root, value } = show(() => [{ key: 'terms', label: 'Payment', value: options.find((option) => String(option.value) === terms.value)?.label, edit: { value: terms.value, options, required: true } }], { save })
  const take = async (words: string) => {
    root.querySelector<HTMLButtonElement>('button[name="terms"]')!.click(); await settle()
    ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => option.textContent?.includes(words))!.click(); await settle()
  }
  const shown = () => root.querySelector('button[name="terms"]')!.getAttribute('aria-label')
  await take('60 days'); await take('30 days')
  answers[0]!(false); await settle()
  expect([sent, shown()]).toEqual([['60', '30'], 'Payment: 30 days net'])
  answers[1]!(true); await settle()
  expect([terms.value, shown(), value().querySelector('[role="alert"]')]).toEqual(['30', 'Payment: 30 days net', null])
})

test('the text of an open field belongs to its record: never saved to the next one, and there again on the way back', async () => {
  const at = ref('bo')
  const mails = reactive<Record<string, string>>({ bo: 'bo@li.example', ada: 'ada@okafor.example' })
  const saved: string[] = []
  const { root } = mount(() => h(DescriptionList, {
    record: at.value, items: [{ key: 'mail', label: 'Mail', value: mails[at.value], edit: { type: 'email', required: true } }],
    save: async (name: string, value: string) => { saved.push(`${at.value} ${name}=${value}`) },
  }))
  const field = () => root.querySelector('input')
  root.querySelector<HTMLButtonElement>('button[aria-label="Change Mail"]')!.click(); await settle()
  field()!.value = 'bo at li'; field()!.dispatchEvent(new Event('input', { bubbles: true })); await settle()
  at.value = 'ada'; await settle()
  expect([field(), root.querySelector('dd')!.textContent]).toEqual([null, 'ada@okafor.example'])
  at.value = 'bo'; await settle()
  expect(field()!.value).toBe('bo at li')
  expect(saved).toEqual([])
  key(field()!, 'Escape'); await settle()
  at.value = 'ada'; await settle(); at.value = 'bo'; await settle()
  expect(field()).toBeNull()
})

test('Escape and Ctrl with Enter belong to a letter that is still being composed', async () => {
  const { items, save, saved } = customer()
  const { press, field, type } = show(items, { save })
  await press('Change Phone'); await type('に')
  const composing = (name: string) => field()!.dispatchEvent(new KeyboardEvent('keydown', { key: name, ctrlKey: name === 'Enter', isComposing: true, bubbles: true, cancelable: true }))
  composing('Escape'); composing('Enter'); await settle()
  expect([field()?.value, saved]).toEqual(['に', []])
})
