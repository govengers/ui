// DescriptionList mounted: what is missing is said, 0 is not missing, a value is changed in its place
// and stays open with a sentence when that was refused.
import { expect, test } from 'bun:test'
import { h, reactive, ref } from 'vue'
import { key, mount, pressAway, settle } from '../../scripts/test/mount'
import { own } from '../changed'
import { toasts } from '../Toast/toast'
import DescriptionList, { type Description } from './DescriptionList.vue'

function show(items: () => Description[], props: Record<string, unknown> = {}, slots: Record<string, (scope: never) => unknown> = {}) {
  const { root, unmount } = mount(DescriptionList, () => ({ items: items(), ...props }), slots)
  const value = (nth = 0) => root.querySelectorAll('dd')[nth]!
  const press = async (name: string) => { root.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!.click(); await settle() }
  const field = () => root.querySelector<HTMLInputElement>('input, textarea')
  const type = async (text: string) => { const input = field()!; input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); await settle() }
  const send = async () => { root.querySelector('form')!.requestSubmit(); await settle() }
  return { root, value, press, field, type, send, unmount }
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

test('an address goes on in the next line after the @, only then before a dot, and reads as one', () => {
  const view = mount({ render: () => h(DescriptionList, { items: [{ key: 'mail', label: 'E-mail', value: 'dispatch@field-works.example', href: 'mailto:dispatch@field-works.example' }] }) })
  const link = view.root.querySelector('a')!
  expect([link.textContent, link.querySelector('.ui-description__place')!.innerHTML.replace(/<!--.*?-->/g, '')]).toEqual(['dispatch@field-works.example', 'field-works<wbr>.example'])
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

test('left by a press, the field goes when the press has landed: the rows below move up; what was typed is sent at once', async () => {
  const { items, save, saved } = customer()
  const { root, press, field, type } = show(items, { save })
  await press('Change Phone')
  await pressAway(root, () => expect(field()).not.toBeNull())
  expect([field(), saved]).toEqual([null, []])
  await press('Change Phone'); await type('143')
  await pressAway(root, () => expect([field() !== null, saved]).toEqual([true, ['phone=143']]))
  expect(field()).toBeNull()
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

test('the record goes with the field open: what is right is saved, what is not, or is refused afterwards, is said with what was typed', async () => {
  const said = () => toasts.splice(0).map(({ message, detail }) => `${message} ${detail}`)
  const leave = async (text: string, refuse?: () => unknown) => {
    const { items, save, saved } = customer(refuse)
    const { press, type, unmount } = show(items, { save })
    await press('Change Limit'); await type(text)
    unmount()
    await settle()
    return saved
  }
  expect([await leave('6000'), said()]).toEqual([['limit=6000'], []])
  expect(await leave('')).toEqual([])
  expect(said()).toEqual(['Limit was not saved Fill this in.'])
  expect(await leave('6000 €', () => Object.assign(new Error('no'), { status: 422, code: 'invalid', fields: { limit: 'Whole euros, without a sign.' } }))).toHaveLength(1)
  expect(said()).toEqual(['Limit was not saved “6000 €”: Whole euros, without a sign.'])
  expect(await leave('5000')).toEqual([])
  expect(said()).toEqual([])
})

test('somebody else changes the value while it is typed: that is said, and only who has read it replaces it', async () => {
  const { items, record, save, saved } = customer()
  const { root, press, field, type, send, unmount } = show(items, { save, of: 'Café Lindgrün' })
  const change = async (phone: string) => { record['phone'] = phone; await settle() }
  await press('Change Phone')
  await change('143')
  expect([field()!.value, root.querySelector('[role="alert"]')]).toEqual(['143', null])
  await type('150')
  await change('144')
  expect([field()!.value, root.querySelector('[role="alert"]')?.textContent]).toEqual(['150', 'Somebody else has changed it to “144”. Saving replaces that.'])
  field()!.blur(); await settle()
  expect([saved, field() !== null]).toEqual([[], true])
  await send()
  expect([saved, field()]).toEqual([['phone=150'], null])
  await press('Change Phone'); await type('160'); await change('')
  unmount(); await settle()
  expect([saved.length, toasts.splice(0).map(({ message, detail }) => `${message} ${detail}`)]).toEqual([1, ['Phone (Café Lindgrün) was not saved “160”: Somebody else has changed it to “Not set”. Saving replaces that.']])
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

/** One list that shows one record after the other, and a server that answers by hand. */
function records(items: (at: string) => Description[], slots: Record<string, (scope: never) => unknown> = {}) {
  const at = ref('bo')
  const sent: string[] = []
  const answers: { ok: () => void; no: (words: string) => void }[] = []
  const { root } = mount(() => h(DescriptionList, {
    record: at.value, items: items(at.value),
    save: (name: string, value: string) => new Promise<void>((ok, fail) => {
      sent.push(`${at.value} ${name}=${value}`)
      answers.push({ ok, no: (words) => fail(Object.assign(new Error('no'), { status: 422, code: 'invalid', fields: { [name]: words } })) })
    }),
  }, slots))
  const go = async (to: string) => { at.value = to; await settle() }
  return { root, sent, answers, go, field: () => root.querySelector('input') }
}

test('a choice that waits for the one before it is never sent to the next record', async () => {
  const options = [{ value: 14, label: '14 days net' }, { value: 30, label: '30 days net' }, { value: 60, label: '60 days net' }]
  const { root, sent, answers, go } = records(() => [{ key: 'terms', label: 'Payment', value: '30 days net', edit: { value: 30, options, required: true } }])
  for (const words of ['14 days', '60 days']) {
    root.querySelector<HTMLButtonElement>('button[name="terms"]')!.click(); await settle()
    ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => option.textContent?.includes(words))!.click(); await settle()
  }
  await go('ada')
  answers[0]!.ok()
  // As long as a new value is waited for, and a little more.
  await new Promise((done) => setTimeout(done, 3100)); await settle()
  expect(sent).toEqual(['bo terms=14'])
}, 10_000)

test('a refused field that is there again says why, and is not sent once more by leaving it', async () => {
  const { root, sent, answers, go, field } = records((at) => [{ key: 'mail', label: 'Mail', value: `${at}@li.example`, edit: true }])
  root.querySelector<HTMLButtonElement>('button[aria-label="Change Mail"]')!.click(); await settle()
  field()!.value = 'bo@li.com'; field()!.dispatchEvent(new Event('input', { bubbles: true })); await settle()
  root.querySelector('form')!.requestSubmit(); await settle()
  answers[0]!.no('This address does not take mail.'); await settle()
  await go('ada'); await go('bo')
  expect([field()!.value, root.querySelector('dd')!.textContent!.includes('This address does not take mail.')]).toEqual(['bo@li.com', true])
  field()!.focus(); field()!.blur(); await settle()
  expect(sent).toHaveLength(1)
})

test('what the browser found wrong is said again as well, and the focus stays where it is', async () => {
  const { root, go, field } = records((at) => [{ key: 'mail', label: 'Mail', value: `${at}@li.example`, edit: { type: 'email' } }])
  root.querySelector<HTMLButtonElement>('button[aria-label="Change Mail"]')!.click(); await settle()
  field()!.value = 'no mail'; field()!.dispatchEvent(new Event('input', { bubbles: true })); await settle()
  await go('ada'); await go('bo')
  expect([field()!.value, field()!.getAttribute('aria-invalid')]).toEqual(['no mail', 'true'])
  expect(document.activeElement).not.toBe(field())
})

test('what stays behind in a field is said once with whose it is, never sent, and somebody else\'s change is still said on the way back', async () => {
  const phones = reactive<Record<string, string>>({ bo: '142', ada: '7' })
  const at = ref('bo')
  let sent = 0
  const { root } = mount(() => h(DescriptionList, { record: at.value, of: at.value === 'bo' ? 'Bo Li' : 'Ada Okafor', items: [{ key: 'phone', label: 'Phone', value: phones[at.value], edit: true }], save: async () => { sent++ } }))
  const go = async (to: string) => { at.value = to; await settle() }
  const said = () => toasts.splice(0).map(({ message, detail }) => `${message} ${detail}`)
  said()
  root.querySelector<HTMLButtonElement>('button[aria-label="Change Phone"]')!.click(); await settle()
  const field = () => root.querySelector('input')!
  field().value = '150'; field().dispatchEvent(new Event('input', { bubbles: true })); await settle()
  await go('ada')
  expect([sent, said()]).toEqual([0, ['Phone (Bo Li) was not saved “150”: It stays in the field until you come back.']])
  phones['bo'] = '144'
  for (let time = 0; time < 2; time++) {
    await go('bo')
    expect([field().value, root.querySelector('[role="alert"]')?.textContent, said()]).toEqual(['150', 'Somebody else has changed it to “144”. Saving replaces that.', []])
    await go('ada')
  }
  expect([sent, said()]).toEqual([0, []])
})

test('two lists with a record of the same number keep their drafts apart', async () => {
  const lists = () => mount(() => h(DescriptionList, { record: 42, items: [{ key: 'note', label: 'Note', value: 'Ring twice', edit: true }], save: async () => { throw new Error('no') } }))
  const customers = lists()
  customers.root.querySelector<HTMLButtonElement>('button[aria-label="Change Note"]')!.click(); await settle()
  const field = customers.root.querySelector('input')!
  field.value = 'Ring once'; field.dispatchEvent(new Event('input', { bubbles: true })); await settle()
  customers.unmount()
  expect(lists().root.querySelector('input')).toBeNull()
})

test('what is set is said, also when it is none of the options any more', async () => {
  const { root } = show(() => [{ key: 'folder', label: 'Folder', value: 'Finance / 2019', edit: { value: 'f-19', options: [{ value: 'f-26', label: 'Finance / 2026' }] } }], { save: async () => undefined })
  await settle()
  expect(root.querySelector('button[name="folder"]')!.getAttribute('aria-label')).toBe('Folder: Finance / 2019')
})

test('a control of your own knows that it is being saved, and what is changed meanwhile is not lost', async () => {
  const { root, sent, answers } = records(() => [{ key: 'limit', label: 'Limit', value: '5000', edit: true }], {
    'edit-limit': (({ value, update, busy }: { value: string; update: (value: string) => void; busy: boolean }) => h('input', { name: 'own', value, 'data-busy': busy || undefined, onInput: (event: Event) => update((event.target as HTMLInputElement).value) })) as never,
  })
  const own = () => root.querySelector<HTMLInputElement>('input[name="own"]')
  const type = async (text: string) => { own()!.value = text; own()!.dispatchEvent(new Event('input', { bubbles: true })); await settle() }
  root.querySelector<HTMLButtonElement>('button[aria-label="Change Limit"]')!.click(); await settle()
  await type('6000'); root.querySelector('form')!.requestSubmit(); await settle()
  expect(own()!.hasAttribute('data-busy')).toBe(true)
  await type('7000')
  own()!.focus()
  answers[0]!.ok()
  await new Promise((done) => setTimeout(done, 3100)); await settle()
  expect(own()!.value).toBe('7000')
  own()!.blur(); await settle()
  expect(sent).toEqual(['bo limit=6000', 'bo limit=7000'])
}, 10_000)

test('in a form around it, Enter saves the value and does not send the form', async () => {
  let sent = 0
  const saved: string[] = []
  const { root } = mount(() => h('form', { onSubmit: (event: Event) => { event.preventDefault(); sent++ } }, [
    h(DescriptionList, { items: [{ key: 'phone', label: 'Phone', value: '142', edit: true }], save: async (_: string, value: string) => { saved.push(value) } }),
  ]))
  root.querySelector<HTMLButtonElement>('button[aria-label="Change Phone"]')!.click(); await settle()
  const field = root.querySelector('input')!
  field.value = '143'; field.dispatchEvent(new Event('input', { bubbles: true })); await settle()
  field.form!.requestSubmit(); await settle()
  expect([saved, sent]).toEqual([['143'], 0])
})

test('what was saved while somebody was at another record is no draft when they come back', async () => {
  const values = reactive<Record<string, string>>({ bo: '1', ada: '2' })
  const { root, answers, go, field } = records((at) => [{ key: 'phone', label: 'Phone', value: values[at], edit: true }])
  root.querySelector<HTMLButtonElement>('button[aria-label="Change Phone"]')!.click(); await settle()
  field()!.value = '3'; field()!.dispatchEvent(new Event('input', { bubbles: true })); await settle()
  root.querySelector('form')!.requestSubmit(); await settle()
  await go('ada')
  answers[0]!.ok(); values['bo'] = '3'; await settle()
  await go('bo')
  expect([field(), root.querySelector('dd')!.textContent!.trim()]).toEqual([null, '3'])
})

test('a value that came with its name by the own act is tinted, one that somebody else brought is not', async () => {
  const names = ref(['phone'])
  const { root } = show(() => names.value.map((key) => ({ key, label: key, value: 'x' })))
  const tinted = () => [...root.querySelectorAll('.ui-changed')].map((each) => each.closest('div:has(> dt)')!.querySelector('dt')!.textContent)
  names.value = ['phone', 'tags']
  await settle()
  expect(tinted()).toEqual([])
  own(() => { names.value = ['phone', 'tags', 'note'] })
  await settle()
  expect(tinted()).toEqual(['note'])
})
