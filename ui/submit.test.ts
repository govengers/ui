// submit: one call behind a form, mounted; the browser's checks are jsdom's.
import { afterEach, describe, expect, jest, test } from 'bun:test'
import { defineComponent, h, nextTick, ref, watch, type Component, type VNodeChild } from 'vue'
import { createI18n } from 'vue-i18n'
import { mount, settle, type Mounted } from '../scripts/test/mount'
import { ApiError, NetworkError } from '../demo/src/api/runtime'
import { messages } from './messages'
import CheckboxGroup from './Checkbox/CheckboxGroup.vue'
import Combobox from './Combobox/Combobox.vue'
import Field from './Field/Field.vue'
import TokenField from './TokenField/TokenField.vue'
import { errorText, fieldText, isTemporary, useSubmit, type Once, type Submission } from './submit'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

/** A call that is answered by hand. */
function call() {
  const calls: { signal: AbortSignal; ok: () => void; fail: (failure: unknown) => void }[] = []
  return { calls, send: (signal: AbortSignal) => new Promise<void>((ok, fail) => void calls.push({ signal, ok, fail })) }
}
function show(send: Parameters<typeof useSubmit>[0], fields: (job: Submission) => VNodeChild[] = () => [h('input', { name: 'name', required: true, value: 'Kontor Nord' }), h('input', { name: 'email', type: 'email' })]) {
  let job!: Submission
  view = mount(defineComponent(() => {
    job = useSubmit(send)
    return () => h('form', { ...job.form }, [...fields(job), h('button', { class: 'save', type: 'submit', 'aria-busy': job.busy.value }, 'Save')])
  }))
  const root = view.root
  const field = (name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  return {
    job,
    field,
    send: async () => {
      root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
      await settle(1)
    },
    save: root.querySelector<HTMLButtonElement>('.save')!,
    async type(name: string, value: string) {
      field(name).focus()
      field(name).value = value
      field(name).dispatchEvent(new Event('change', { bubbles: true }))
      field(name).blur()
      await settle(1)
    },
  }
}
const refusal = (fields?: Record<string, string>, message = 'the request is not valid') => new ApiError(400, { code: 'invalid_request', message, ...(fields ? { fields } : {}) })

describe('the call', () => {
  test('a field may be named like something every object has', async () => {
    const { calls, send } = call()
    const form = show(send, () => [h('input', { name: 'constructor', required: true })])
    await form.send()
    expect([calls.length, form.job.errors['constructor']]).toEqual([0, 'Fill this in.'])
  })

  test('runs once however often it is pressed, and once more after it was answered', async () => {
    const { calls, send } = call()
    const form = show(send)
    await form.send()
    await form.send()
    expect([calls.length, form.job.busy.value]).toEqual([1, true])
    calls[0]!.ok()
    await settle(1)
    expect(form.job.busy.value).toBe(false)
    await form.send()
    expect(calls.length).toBe(2)
  })

  test('a field that went meanwhile cannot say that it was refused: it stands beside the button', async () => {
    const { calls, send } = call()
    const there = ref(true)
    const form = show(send, () => there.value ? [h('input', { name: 'email', value: 'a@b.example' })] : [])
    await form.send()
    there.value = false
    await settle(1)
    calls[0]!.fail(refusal({ email: 'This address does not take mail.' }, 'The address does not take mail.'))
    await settle(1)
    expect(form.job.error.value).toBe('The address does not take mail.')
  })
  test.each(['disabled', 'readonly'])('a field that was %s while the call ran says itself what was refused, and has the focus', async (locked) => {
    const { calls, send } = call()
    let form!: ReturnType<typeof show>
    form = show(send, () => [h('textarea', { name: 'reason', [locked]: form?.job.busy.value ?? false, value: 'Too dear' })])
    form.field('reason').focus()
    await form.send()
    expect(form.field('reason').matches(`[${locked}]`)).toBe(true)
    calls[0]!.fail(refusal({ reason: 'Say which line.' }))
    await settle(2)
    expect([form.job.errors['reason'], form.job.error.value, document.activeElement]).toEqual(['Say which line.', '', form.field('reason')])
    // Left as it was, it is still what was refused.
    form.field('reason').blur()
    await settle(1)
    expect(form.job.errors['reason']).toBe('Say which line.')
  })
  test('whoever waits for the end of the call finds the refusal there', async () => {
    const { calls, send } = call()
    const form = show(send, () => [h('input', { name: 'email', value: 'a@b.example' })])
    const found: unknown[] = []
    watch(form.job.busy, (busy) => { if (!busy) found.push({ ...form.job.errors }) }, { flush: 'sync' })
    await form.send()
    calls[0]!.fail(refusal({ email: 'This address does not take mail.' }))
    await settle(1)
    expect(found).toEqual([{ email: 'This address does not take mail.' }])
  })
  test('says for a moment that it went through, not after a failure, and not into the next call', async () => {
    const { calls, send } = call()
    const { job } = show(send)
    const seen = async () => { await settle(1); return job.done.value }
    void job.submit()
    calls[0]!.fail(new NetworkError('gone'))
    expect(await seen()).toBe(false)
    void job.submit()
    calls[1]!.ok()
    expect(await seen()).toBe(true)
    void job.submit()
    expect(await seen()).toBe(false)
    jest.useFakeTimers()
    calls[2]!.ok()
    for (let round = 0; round < 8; round++) await nextTick()
    expect(job.done.value).toBe(true)
    jest.advanceTimersByTime(1499)
    expect(job.done.value).toBe(true)
    jest.advanceTimersByTime(1)
    expect(job.done.value).toBe(false)
    jest.useRealTimers()
  })
  test('one that was let go of has no hand in the next: what it still prepares is its own, and nothing listens for it', async () => {
    const kept: { once: Once; signal: AbortSignal; fail: (failure: unknown) => void }[] = []
    const { job } = show((signal, once) => new Promise((_, fail) => void kept.push({ once, signal, fail })))
    let heard = 0
    const { addEventListener, removeEventListener } = document
    document.addEventListener = ((...of: Parameters<typeof addEventListener>) => { heard++; addEventListener.apply(document, of) }) as typeof addEventListener
    document.removeEventListener = ((...of: Parameters<typeof removeEventListener>) => { heard--; removeEventListener.apply(document, of) }) as typeof removeEventListener
    void job.submit()
    expect(heard).toBeGreaterThan(0)
    job.clear()
    Object.assign(document, { addEventListener, removeEventListener })
    expect(heard).toBeLessThanOrEqual(0)
    const next = job.submit()
    expect(kept[0]!.once({ name: 'Kontor' }, () => 'of the first')).toBe('of the first')
    expect(kept[1]!.once({ name: 'Kontor' }, () => 'of the second')).toBe('of the second')
    kept[1]!.fail(new NetworkError('gone'))
    expect(await next).toBe(false)
  })
  test('what it makes is made once: tried again after no answer it is the same, after a refusal, a change or a success another', async () => {
    // The first one still runs: that is no refusal, and the next try has to be the same call, too.
    const answers = [new NetworkError('gone'), new ApiError(409, { code: 'in_progress', message: 'no' }), new NetworkError('gone'), new ApiError(409, { code: 'conflict', message: 'no' }), undefined, undefined]
    const content = { lines: 1 }
    const keys: number[] = []
    const { job } = show(async (_, once) => {
      keys.push(once({ ...content }, () => keys.length))
      const answer = answers.shift()
      if (answer) throw answer
    })
    for (let time = 0; time < 3; time++) await job.submit()
    content.lines = 2
    for (let time = 0; time < 3; time++) await job.submit()
    expect(keys).toEqual([0, 0, 0, 3, 4, 5])
  })
  test('what got no answer keeps its key while the server still works on it, and when something else is refused meanwhile', async () => {
    const answers = [new NetworkError('gone'), new ApiError(409, { code: 'in_progress', message: 'still running' }), new ApiError(400, { code: 'invalid_request', message: 'no' }), undefined]
    const content = { lines: 1 }
    const keys: number[] = []
    const { job } = show(async (_, once) => {
      keys.push(once({ ...content }, () => keys.length))
      const answer = answers.shift()
      if (answer) throw answer
    })
    await job.submit()
    await job.submit()
    content.lines = 2
    await job.submit()
    content.lines = 1
    await job.submit()
    expect(keys).toEqual([0, 0, 2, 0])
  })
  test('answers every press with how it went', async () => {
    const { calls, send } = call()
    const { job } = show(send)
    const presses = [job.submit(), job.submit()]
    calls[0]!.fail(new NetworkError('gone'))
    expect(await Promise.all(presses)).toEqual([false, false])
    const again = job.submit()
    calls[1]!.ok()
    expect(await again).toBe(true)
    expect(job.error.value).toBe('')
  })
  test('is told when nobody waits any more, and says nothing then', async () => {
    const { calls, send } = call()
    const { job } = show(send)
    void job.submit()
    view!.unmount()
    expect(calls[0]!.signal.aborted).toBe(true)
    calls[0]!.fail(new Error('late'))
    await settle(1)
    expect(job.error.value).toBe('')
  })
  test('one the person stopped is no failure', async () => {
    const { calls, send } = call()
    const { job } = show(send)
    const press = job.submit()
    calls[0]!.fail(new DOMException('stopped', 'AbortError'))
    expect([await press, job.error.value]).toEqual([false, ''])
  })
})

describe('what is wrong before it is sent', () => {
  test('stands at the field, the first one has the focus, nothing is sent', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.field('name').value = ''
    form.field('email').value = 'ines@'
    await form.send()
    expect(calls.length).toBe(0)
    expect(form.job.errors).toEqual({ name: 'Fill this in.', email: 'Write an email address like name@example.com.' })
    expect(document.activeElement).toBe(form.field('name'))
    expect(view!.root.querySelector('form')!.noValidate).toBe(true)
  })
  test('is said on leaving a field that holds something wrong or was emptied, not for one that was only passed through', async () => {
    const form = show(call().send)
    form.field('name').value = ''
    form.field('name').focus()
    form.field('name').blur()
    expect(form.job.errors).toEqual({})
    await form.type('name', '')
    expect(form.job.errors['name']).toBe('Fill this in.')
    await form.type('name', 'Kontor Nord')
    await form.type('email', 'ines@')
    expect(form.job.errors['email']).toBe('Write an email address like name@example.com.')
    // While it is mended the sentence keeps up.
    form.field('email').required = true
    form.field('email').value = ''
    form.field('email').dispatchEvent(new Event('input', { bubbles: true }))
    expect(form.job.errors['email']).toBe('Fill this in.')
    await form.type('email', 'ines@kontor.example')
    expect(form.job.errors).toEqual({})
  })
  test('goes with what is chosen from a list, where no key was pressed; what the server refused stays', async () => {
    const people = ref<string[]>([])
    const place = ref<string | null>(null)
    const options = [{ value: 'signe', label: 'Signe Holm' }]
    const { calls, send } = call()
    const form = show(send, ({ errors }) => [
      h(Field as Component, { label: 'To', error: errors['people'], required: true }, { default: () => h(TokenField as Component, { name: 'people', modelValue: people.value, options }) }),
      h(Field as Component, { label: 'Post in', error: errors['place'], required: true }, { default: () => h(Combobox as Component, { name: 'place', modelValue: place.value, options }) }),
    ])
    await form.send()
    expect({ ...form.job.errors }).toEqual({ people: 'Fill this in.', place: 'Fill this in.' })
    people.value = ['signe']
    await settle(2)
    expect({ ...form.job.errors }).toEqual({ place: 'Fill this in.' })
    place.value = 'signe'
    await settle(2)
    expect({ ...form.job.errors }).toEqual({})
    await form.send()
    calls[0]!.fail(refusal({ people: 'Signe is away.' }))
    await settle(2)
    place.value = null
    people.value = ['signe']
    await settle(2)
    expect({ ...form.job.errors }).toEqual({ people: 'Signe is away.' })
  })
  test('says the limit, the choice, the tick and the form a pattern asks for', async () => {
    const form = show(call().send, () => [
      h('input', { name: 'days', type: 'number', min: 1, max: 30, value: 40 }),
      h('input', { name: 'terms', type: 'checkbox', required: true }),
      h('select', { name: 'country', required: true }, [h('option', { value: '' }), h('option', { value: 'DE' })]),
      h('input', { name: 'iban', pattern: '[A-Z]{2}[0-9 ]+', title: 'Two letters, then digits.', value: '12' }),
    ])
    await form.send()
    expect(form.job.errors).toEqual({ days: 'At most 30.', terms: 'Tick this to go on.', country: 'Choose one of these.', iban: 'Two letters, then digits.' })
  })
})

describe('what the server refuses', () => {
  test('stands at its field in our words and goes with the value it was about', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.field('email').value = 'ines@kontor.example'
    await form.send()
    calls[0]!.fail(refusal({ email: 'already exists' }))
    await settle(1)
    expect([form.job.errors['email'], form.job.error.value, document.activeElement]).toEqual(['This is taken already. Use another one.', '', form.field('email')])
    // Left as it was: the same answer would come again.
    await form.type('email', 'ines@kontor.example')
    expect(form.job.errors['email']).toBe('This is taken already. Use another one.')
    await form.type('email', 'i.halvorsen@kontor.example')
    expect(form.job.errors).toEqual({})
  })
  test('nor about one that a button in the form has written anew, the rest beside an amount', async () => {
    const { calls, send } = call()
    const form = show(send, () => [h('input', { name: 'amount', value: '120' }), h('button', { class: 'rest', type: 'button', onClick: () => { form.field('amount').value = '89' } }, 'The rest')])
    await form.send()
    view!.root.querySelector<HTMLButtonElement>('.rest')!.click()
    calls[0]!.fail(refusal({ amount: 'More than is open.' }))
    await settle(1)
    expect([form.job.errors, form.job.error.value]).toEqual([{}, 'The server did not accept this. Check what you entered.'])
  })
  test('about a value that was put right while the call ran is not said at the field, but beside the button', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.field('email').value = 'ines@kontor.example'
    await form.send()
    form.field('email').value = 'i.halvorsen@kontor.example'
    form.field('email').dispatchEvent(new Event('input', { bubbles: true }))
    calls[0]!.fail(refusal({ email: 'already exists' }))
    await settle(1)
    expect([form.job.errors, form.job.error.value]).toEqual([{}, 'The server did not accept this. Check what you entered.'])
  })
  test('nor where the control says only at its end that it holds something else', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.field('email').value = 'ines@kontor.example'
    await form.send()
    form.field('email').value = 'i.halvorsen@kontor.example'
    form.field('email').dispatchEvent(new Event('change', { bubbles: true }))
    calls[0]!.fail(refusal({ email: 'already exists' }))
    await settle(1)
    expect({ ...form.job.errors }).toEqual({})
  })
  test('is said at a field that only wrote its value anew when it was left', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.field('email').value = 'INES@kontor.example'
    await form.send()
    form.field('email').value = 'ines@kontor.example'
    calls[0]!.fail(refusal({ email: 'already exists' }))
    await settle(1)
    expect(form.job.errors['email']).toBe('This is taken already. Use another one.')
  })
  test('about boxes of one name goes when the box for all of them, which has no name, ticks them', async () => {
    const { calls, send } = call()
    const papers = ref<(string | number)[]>([])
    const form = show(send, () => [h(CheckboxGroup, { modelValue: papers.value, 'onUpdate:modelValue': (value: (string | number)[]) => { papers.value = value }, all: 'All papers', name: 'papers', options: [{ value: 'note', label: 'Delivery note' }, { value: 'labels', label: 'Pallet labels' }] })])
    await form.send()
    calls[0]!.fail(refusal({ papers: 'The driver needs at least one paper.' }))
    await settle(1)
    expect(form.job.errors['papers']).toBe('The driver needs at least one paper.')
    form.field('papers').closest('.ui-checkbox-group')!.querySelector('input')!.click()
    await settle(1)
    expect([papers.value, form.job.errors['papers']]).toEqual([['note', 'labels'], undefined])
  })
  test('about an empty Combobox goes with the first letter: a name half typed is no error, nor one that Enter has chosen', async () => {
    const chosen = ref<string | null>(null)
    const form = show(call().send, () => [h(Combobox, { 'modelValue': chosen.value, 'onUpdate:modelValue': (value: string | number | null | undefined) => { chosen.value = value as string | null }, 'name': 'customer', 'required': true, 'options': [{ value: 'quay', label: 'Kontor Nord' }], 'create': () => ({ value: 'new', label: 'New' }) })])
    await form.send()
    expect(form.job.errors['customer']).toBe('Fill this in.')
    const field = form.field('customer')
    field.value = 'kon'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    expect(form.job.errors['customer']).toBeUndefined()
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await settle(1)
    expect([chosen.value, form.job.errors['customer']]).toEqual(['quay', undefined])
  })
  test('about one radio goes when another one of its name is chosen', async () => {
    const { calls, send } = call()
    const form = show(send, () => ['express', 'counter'].map((value, index) => h('input', { type: 'radio', name: 'delivery', value, checked: index === 0 })))
    await form.send()
    calls[0]!.fail(refusal({ delivery: 'Express is full for tomorrow' }))
    await settle(1)
    expect(form.job.errors['delivery']).toBe('Express is full for tomorrow.')
    expect((document.activeElement as HTMLInputElement).value).toBe('express')
    const other = view!.root.querySelector<HTMLInputElement>('[value="counter"]')!
    other.checked = true
    other.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(1)
    expect(form.job.errors).toEqual({})
  })
  test('takes the focus to the radio that is on, not to the first of its name', async () => {
    const { calls, send } = call()
    const form = show(send, () => ['solo', 'team'].map((value, index) => h('input', { type: 'radio', name: 'plan', value, checked: index === 1 })))
    await form.send()
    calls[0]!.fail(refusal({ plan: 'Team needs a billing address first' }))
    await settle(1)
    expect((document.activeElement as HTMLInputElement).value).toBe('team')
  })
  test('about a field that is not on the screen is said beside the button', async () => {
    const { calls, send } = call()
    const form = show(send)
    await form.send()
    calls[0]!.fail(refusal({ position: 'must be a finite number' }))
    await settle(1)
    expect(form.job.error.value).toBe('The server did not accept this. Check what you entered.')
  })
  test('a correction waits until the press that left the field has hit its target', async () => {
    const { calls, send } = call()
    const form = show(send)
    await form.send()
    calls[0]!.fail(refusal({ name: 'must not be empty' }))
    await settle(1)
    window.dispatchEvent(new PointerEvent('pointerdown'))
    await form.type('name', 'Kontor Sued')
    expect(form.job.errors['name']).toBe('Fill this in.')
    window.dispatchEvent(new PointerEvent('pointerup'))
    await settle(1)
    expect(form.job.errors).toEqual({})
  })
  test('for somebody who types on elsewhere: the focus stays with them, and it is said beside the button, too', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.save.focus()
    await form.send()
    form.field('name').focus()
    form.field('name').dispatchEvent(new Event('input', { bubbles: true }))
    calls[0]!.fail(refusal({ email: 'already exists' }))
    await settle(1)
    expect([document.activeElement, form.job.errors['email'], form.job.error.value]).toEqual([form.field('name'), 'This is taken already. Use another one.', 'The server did not accept this. Check what you entered.'])
  })
  test('for somebody who types in the refused field itself it stands there and nowhere else', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.save.focus()
    await form.send()
    form.field('email').focus()
    form.field('email').dispatchEvent(new Event('input', { bubbles: true }))
    calls[0]!.fail(refusal({ email: 'already exists' }))
    await settle(1)
    expect([form.job.errors['email'], form.job.error.value]).toEqual(['This is taken already. Use another one.', ''])
  })
  test('at a field in a part that is not shown, it is said beside the button, by its name', async () => {
    const { calls, send } = call()
    const form = show(send, () => [h('label', { for: 'vat' }, [h('span', 'VAT number'), h('span', '*')]), h('input', { id: 'vat', name: 'vat', required: true })])
    form.field('vat').checkVisibility = () => false
    await form.send()
    expect([calls.length, form.job.error.value]).toEqual([0, 'VAT number: Fill this in.'])
  })
  test('every one that is not shown is named there, and the focus goes to the first that is', async () => {
    const { calls, send } = call()
    const form = show(send, () => ['vat', 'name', 'terms'].map((name) => h('input', { name, 'aria-label': name })))
    form.field('vat').checkVisibility = form.field('terms').checkVisibility = () => false
    form.save.focus()
    await form.send()
    calls[0]!.fail(refusal({ vat: 'Not a number we know.', name: 'must not be empty', terms: 'Please agree.' }))
    await settle(1)
    expect(document.activeElement).toBe(form.field('name'))
    expect(form.job.error.value).toBe('vat: Not a number we know. terms: Please agree.')
  })
  test('one that is not shown is named there also when somebody has typed on meanwhile', async () => {
    const { calls, send } = call()
    const form = show(send, () => ['vat', 'email'].map((name) => h('input', { name, 'aria-label': name === 'vat' ? 'VAT number' : 'Email' })))
    form.field('vat').checkVisibility = () => false
    await form.send()
    form.field('email').focus()
    form.field('email').dispatchEvent(new Event('input', { bubbles: true }))
    calls[0]!.fail(refusal({ vat: 'Not a number we know.', email: 'already exists' }))
    await settle(1)
    expect([document.activeElement, form.job.errors['email'], form.job.error.value]).toEqual([form.field('email'), 'This is taken already. Use another one.', 'VAT number: Not a number we know.'])
  })
  test('of a list with several chosen all of them count', async () => {
    const { calls, send } = call()
    const form = show(send, () => [h('select', { name: 'teams', multiple: true }, ['a', 'b', 'c'].map((team) => h('option', { value: team }, team)))])
    const options = [...(form.field('teams') as unknown as HTMLSelectElement).options]
    options[0]!.selected = options[1]!.selected = true
    await form.send()
    options[1]!.selected = false
    options[2]!.selected = true
    form.field('teams').dispatchEvent(new Event('input', { bubbles: true }))
    calls[0]!.fail(refusal({ teams: 'These two do not go together.' }))
    await settle(1)
    expect({ ...form.job.errors }).toEqual({})
  })
  test('about a field that went while the call ran is said beside the button', async () => {
    const { calls, send } = call()
    const pickup = ref(false)
    const form = show(send, () => (pickup.value ? [] : [h('input', { name: 'street', value: 'Hafenstrasse 12' })]))
    form.save.focus()
    await form.send()
    pickup.value = true
    await nextTick()
    calls[0]!.fail(refusal({ street: 'We do not deliver there.' }))
    await settle(1)
    expect([form.job.error.value, document.activeElement]).toEqual(['The server did not accept this. Check what you entered.', form.save])
  })
  test('without a form is said beside the button, also when the server names a field', async () => {
    const { calls, send } = call()
    const { job } = show(send)
    void job.submit()
    calls[0]!.fail(refusal({ id: 'Already revoked.' }, 'This key is gone already.'))
    await settle(1)
    expect(job.error.value).toBe('This key is gone already.')
  })
  test('clear lets go of a call that still runs: its answer changes nothing, and the next press sends anew', async () => {
    const { calls, send } = call()
    const form = show(send)
    await form.send()
    const first = form.job.submit()
    form.job.clear()
    expect([calls[0]!.signal.aborted, form.job.busy.value]).toEqual([true, false])
    await form.send()
    expect([calls.length, form.job.busy.value]).toEqual([2, true])
    calls[0]!.fail(refusal({ name: 'taken' }))
    await settle(1)
    expect([form.job.busy.value, form.job.error.value, { ...form.job.errors }]).toEqual([true, '', {}])
    expect(await first).toBe(false)
    calls[1]!.ok()
    await settle(1)
    expect([form.job.busy.value, form.job.done.value]).toEqual([false, true])
  })
  test('whoever let go of a call is not told that it went through; the page that closed with its success is', async () => {
    const { calls, send } = call()
    const { job } = show(send)
    const [first, , second] = [job.submit(), job.clear(), job.submit()]
    calls[0]!.ok()
    expect(await first).toBe(false)
    view!.unmount()
    calls[1]!.ok()
    expect(await second).toBe(true)
  })
  test('clear forgets all of it', async () => {
    const { calls, send } = call()
    const form = show(send)
    await form.send()
    calls[0]!.fail(refusal({ name: 'taken', position: 'x' }))
    await settle(1)
    form.job.clear()
    expect([form.job.error.value, { ...form.job.errors }]).toEqual(['', {}])
  })
})

describe('the focus', () => {
  test('stays on the button through the call, also when it is disabled meanwhile', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.save.focus()
    await form.send()
    form.save.disabled = true
    form.save.blur()
    calls[0]!.fail(new NetworkError('gone'))
    form.save.disabled = false
    await settle(1)
    expect(document.activeElement).toBe(form.save)
  })
  test('stays where it is after a success, also when a field was emptied and left meanwhile', async () => {
    const { calls, send } = call()
    const form = show(send)
    await form.send()
    await form.type('name', '')
    form.field('email').focus()
    calls[0]!.ok()
    await settle(1)
    expect(document.activeElement).toBe(form.field('email'))
  })
  test('goes on when the pressed control is replaced by what came', async () => {
    const done = ref(false)
    view = mount(defineComponent(() => {
      const { submit } = useSubmit(async () => { done.value = true })
      return () => h('div', done.value ? h('button', { class: 'copy' }, 'Copy key') : h('button', { class: 'create', onClick: submit }, 'Create key'))
    }))
    const create = view.root.querySelector<HTMLButtonElement>('.create')!
    create.focus()
    create.click()
    await nextTick()
    await settle(2)
    expect((document.activeElement as HTMLElement).className).toBe('copy')
  })
  test('is not taken back from where the person went', async () => {
    const { calls, send } = call()
    const form = show(send)
    form.save.focus()
    await form.send()
    form.field('email').focus()
    calls[0]!.ok()
    await settle(1)
    expect(document.activeElement).toBe(form.field('email'))
  })
})

describe('a failure as a sentence', () => {
  const { t } = createI18n({ legacy: false, locale: 'en', messages }).global
  const say = (failure: unknown) => errorText(failure, t)
  test('the name of a fault in the code is no sentence for a person', () => {
    expect(say(new ApiError(400, { code: 'invalid_request', message: 'TypeError: Cannot read total.' }))).not.toContain('TypeError')
  })
  const status = (code: number) => Object.assign(new Error('x'), { status: code })

  test('says what happened and what to do', () => {
    expect(say(new NetworkError('socket closed'))).toBe('The server did not answer. Check the connection and try again.')
    expect(say(new TypeError('Failed to fetch'))).toBe('The server did not answer. Check the connection and try again.')
    expect(say(new ApiError(409, { code: 'conflict', message: 'the request conflicts with the current state' }))).toBe('Somebody changed this in the meantime. Reload the page and try again.')
    expect(say(new ApiError(502, '<html>Bad gateway</html>'))).toBe('Something went wrong on the server. Try again in a moment.')
    expect([say(status(401)), say(status(404)), say(status(413)), say(status(429)), say(status(422)), say(status(503))]).toEqual([
      'Your session has ended. Sign in again.', 'This is no longer there. Somebody may have deleted it.', 'This is too large to send.',
      'Too many tries. Wait a moment and try again.', 'The server did not accept this. Check what you entered.', 'Something went wrong on the server. Try again in a moment.',
    ])
  })
  test('quotes a sentence the server wrote for people, and nothing else of it', () => {
    expect(say(new ApiError(409, { code: 'conflict', message: 'Juniper AG still has 3 open orders.' }))).toBe('Juniper AG still has 3 open orders.')
    for (const message of ['2 payments must be refunded first.', '“Juniper AG” is locked.', 'この請求書は 支払い済みです.']) expect(say(new ApiError(409, { code: 'conflict', message }))).toBe(message)
    expect(say(new ApiError(409, { code: 'conflict', message: 'row 12 is locked.' }))).toBe('Somebody changed this in the meantime. Reload the page and try again.')
    for (const message of ['Error: Something failed.\n    at send (app.ts:7:2).', 'ValidationError: The body is wrong.', 'Something failed.\n  at send (app.ts:7).']) expect(say(new ApiError(400, { code: 'invalid_request', message }))).toBe('The server did not accept this. Check what you entered.')
    expect(say(new ApiError(500, { code: 'internal', message: 'Null pointer in OrderService.' }))).toBe('Something went wrong on the server. Try again in a moment.')
  })
  test('never shows what only a developer can read', () => {
    for (const failure of [new TypeError('Cannot read properties of undefined'), 'nope', null, undefined, { code: 'E_WEIRD' }]) expect(say(failure)).toBe('Something went wrong. Try again in a moment.')
  })
  test('offline is said as such', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    try {
      expect(say(new NetworkError('x'))).toBe('You are offline. Nothing is lost: try again when the connection is back.')
    } finally {
      delete (navigator as unknown as Record<string, unknown>)['onLine']
    }
  })
  test('a field: the server\'s phrase in our words, an unknown one as a sentence', () => {
    const said = (raw: string) => fieldText(raw, t)
    expect(['must not be empty', 'required', 'must be an email address', 'must be one of application/pdf, image/png', 'must be a finite number', 'must be a number of at least 0', 'already exists'].map(said)).toEqual([
      'Fill this in.', 'Fill this in.', 'Write an email address like name@example.com.', 'Choose one of these.', 'Write a number.', 'At least 0.', 'This is taken already. Use another one.',
    ])
    expect([said('must be a time or null'), said('Ends before it starts.')]).toEqual(['Must be a time or null.', 'Ends before it starts.'])
    expect([said('Unbekannt'), said('必須項目')]).toEqual(['Unbekannt.', '必須項目.'])
    expect([said('EMAIL_BLOCKED'), said('invalid'), said('')]).toEqual(Array(3).fill('This was not accepted. Check it and try again.'))
  })
  test('trying again helps where nobody answered or something broke, not where the server said no', () => {
    expect([new NetworkError('x'), status(503), status(429), status(409), status(403), new ApiError(409, { code: 'in_progress', message: 'x' })].map(isTemporary)).toEqual([true, true, true, false, false, true])
  })
  test('every sentence exists in German too', () => {
    const german = createI18n({ legacy: false, locale: 'de', messages }).global.t
    expect(errorText(new NetworkError('x'), german)).toBe('Der Server hat nicht geantwortet. Verbindung prüfen und erneut versuchen.')
    expect(fieldText('must be an email address', german)).toBe('Gib eine E-Mail-Adresse wie name@example.com ein.')
    expect(Object.keys(messages.de.ui).sort()).toEqual(Object.keys(messages.en.ui).sort())
  })
})
