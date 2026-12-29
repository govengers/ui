// MoneyInput, mounted: cents in, cents out, whatever is typed.
import { expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { key, mount, settle } from '../../scripts/test/mount'
import { fill } from '../agent/act'
import Field from '../Field/Field.vue'
import MoneyInput from './MoneyInput.vue'

function show(props: Record<string, unknown> = {}) {
  const value = ref<number | null>((props['modelValue'] as number | undefined) ?? null)
  const live: (number | null)[] = []
  const done: (number | null)[] = []
  let sent = 0
  const { root } = mount(defineComponent(() => () => h('form', { onSubmit: (event: Event) => (event.preventDefault(), sent++) }, [h(Field as Component, { label: 'Paid' }, () => h(MoneyInput as Component, {
    name: 'paid', ...props, modelValue: value.value,
    'onUpdate:modelValue': (next: number | null) => (value.value = next, live.push(next)),
    onChange: (next: number | null) => done.push(next),
  }))])))
  const input = root.querySelector('input')!
  return {
    root, value, live, done, input,
    sent: () => sent,
    said: () => root.querySelector('.ui-field__error')?.textContent ?? '',
    async type(text: string, leave = true) {
      input.focus()
      await settle(1)
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await settle(1)
      if (leave) input.blur()
      await settle(1)
    },
  }
}

test('the total follows while typing, the text is written out on leaving', async () => {
  const { type, value, input, done } = show()
  await type('1.234,5', false)
  expect([value.value, input.value, done]).toEqual([123450, '1.234,5', []])
  input.blur()
  await settle(1)
  expect([value.value, input.value, done]).toEqual([123450, '1,234.50', [123450]])
})

test('inside the field there are no marks between the thousands, and all of it is selected', async () => {
  const { input } = show({ modelValue: 123450 })
  input.focus()
  await settle(1)
  expect([input.value, input.selectionStart, input.selectionEnd]).toEqual(['1234.50', 0, 7])
  input.blur()
  await settle(1)
  expect(input.value).toBe('1,234.50')
})

test('a small sum shows its result while it is typed; an unfinished one keeps the last value', async () => {
  const { root, type, value, live, input } = show()
  await type('45+44.25', false)
  expect([value.value, root.querySelector('.ui-money-input__result')!.textContent]).toEqual([8925, '= 89.25'])
  await type('45+44.25+', false)
  expect([value.value, live]).toEqual([8925, [8925]])
  input.blur()
  await settle(1)
  expect([value.value, input.value]).toEqual([null, '45+44.25+'])
})

test('what is no amount stays, has no value, and is refused with an example', async () => {
  const { type, value, input, said, root, sent } = show({ modelValue: 500 })
  await type('28.12.2026')
  expect([value.value, input.value, said()]).toEqual([null, '28.12.2026', 'Write an amount, like 1,234.50 EUR.'])
  root.querySelector('form')!.requestSubmit()
  expect(sent()).toBe(0)
  await type('28.12')
  expect([value.value, said()]).toEqual([2812, ''])
})

test('an amount in another currency is refused, its own one is read', async () => {
  const { type, value, said } = show()
  await type('USD 120')
  expect([value.value, said()]).toEqual([null, 'Write the amount in EUR.'])
  await type('120,- EUR')
  expect([value.value, said()]).toEqual([12000, ''])
})

test('more decimals than the currency has: what it comes to stands there while typing, and is said after', async () => {
  const { root, type, input } = show()
  await type('1.234', false)
  expect(root.querySelector('.ui-money-input__result')!.textContent).toBe('= 1.23')
  input.blur()
  await settle(1)
  const note = (): string => root.querySelector('.ui-field__note')?.textContent ?? ''
  expect([input.value, note()]).toEqual(['1.23', 'Read as 1.23 EUR, not as 1,234.00 EUR.'])
  await type('44.256')
  expect(note()).toBe('Read as 44.26 EUR, not as 44,256.00 EUR.')
  await type('1234.567')
  expect(note()).toBe('Rounded to 1,234.57 EUR.')
  await type('1234', false)
  expect([note(), root.querySelector('.ui-money-input__result') === null]).toEqual(['', true])
})

test('an amount that is refused is never told as done: nobody saves it', async () => {
  const { type, value, done } = show({ modelValue: 8925, max: 100000 })
  await type('USD 120')
  await type('5000')
  expect([value.value, done]).toEqual([500000, []])
  await type('89.25')
  expect(done).toEqual([])
  await type('90')
  expect(done).toEqual([9000])
})

test('a currency without an amount takes nothing away in silence', async () => {
  const { type, value, said } = show({ modelValue: 142800 })
  await type('€')
  expect([value.value, said()]).toEqual([null, 'Write an amount, like 1,234.50 EUR.'])
  await type('ＵＳＤ 120')
  expect([value.value, said()]).toEqual([null, 'Write the amount in EUR.'])
})

test('two cells of a spreadsheet are not one amount', async () => {
  const { input, said, value } = show()
  const paste = (text: string): Event => {
    const event = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: () => text } })
    input.dispatchEvent(event)
    return event
  }
  input.focus()
  expect(paste('45.00\r\n').defaultPrevented).toBe(false)
  // The browser would make "45 125.00" of it, or "45125.00".
  expect(paste('45\n125.00\n').defaultPrevented).toBe(true)
  await settle(1)
  input.blur()
  await settle(1)
  expect([input.value, value.value, said()]).toEqual(['45\t125.00', null, 'Write an amount, like 1,234.50 EUR.'])
})

test('with room for three decimals 1,250 shows how it was read', async () => {
  const { root, type } = show({ digits: 4 })
  const reads = (): string => root.querySelector('.ui-money-input__result')?.textContent ?? ''
  await type('1,250', false)
  expect(reads()).toBe('= 1,250.0000')
  await type('0.125', false)
  expect(reads()).toBe('')
})

test('1.000 on an English page is said to be 1.00: it was a thousand where it was copied', async () => {
  const { root, type, input } = show()
  await type('1.000 €', false)
  expect(root.querySelector('.ui-money-input__result')!.textContent).toBe('= 1.00')
  input.blur()
  await settle(1)
  expect(root.querySelector('.ui-field__note')!.textContent).toBe('Read as 1.00 EUR, not as 1,000.00 EUR.')
  await type('0.500', false)
  expect(root.querySelector('.ui-money-input__result')).toBeNull()
})

test('a very large amount is not said to be rounded', async () => {
  const { root, type, input } = show()
  await type('100000000000')
  expect([input.value, root.querySelector('.ui-field__note')]).toEqual(['100,000,000,000.00', null])
})

test('limits in the words of the amount', async () => {
  const { type, value, said } = show({ min: 100, max: 238000 })
  await type('2400')
  expect([value.value, said()]).toEqual([240000, 'At most 2,380.00 EUR.'])
  await type('0.5')
  expect(said()).toBe('At least 1.00 EUR.')
})

test('the rest is one press away, as long as the field holds something else', async () => {
  const { root, value, done } = show({ rest: 113770 })
  const button = (): HTMLButtonElement | null => root.querySelector('.ui-money-input__rest')
  expect(button()!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Rest 1,137.70')
  button()!.click()
  await settle(1)
  expect([value.value, done, button() === null]).toEqual([113770, [113770], true])
  expect(show({ rest: 100, readonly: true }).root.querySelector('button')).toBeNull()
})

test('Enter takes the amount before the form is sent, and says it once', async () => {
  const { type, input, done, value } = show()
  await type('2380-2%', false)
  key(input, 'Enter')
  await settle(1)
  input.blur()
  await settle(1)
  expect([value.value, done]).toEqual([233240, [233240]])
})

test('another record replaces what was typed', async () => {
  const { type, value, input, said } = show()
  await type('nonsense')
  value.value = 990
  await settle(1)
  expect([input.value, said()]).toEqual(['9.90', ''])
})

test('a value that comes from outside while the focus is in the field is nobody\'s change', async () => {
  const { value, input, done } = show({ modelValue: 10000 })
  input.focus()
  await settle(1)
  value.value = 20000
  await settle(1)
  input.blur()
  await settle(1)
  expect([input.value, done]).toEqual(['200.00', []])
})

test('Enter that ends a composition takes nothing yet', async () => {
  const { type, input, done } = show()
  await type('１２', false)
  key(input, 'Enter', { isComposing: true })
  expect(done).toEqual([])
  key(input, 'Enter')
  expect(done).toEqual([1200])
})

test('the decimals of the currency, or finer ones', async () => {
  const yen = show({ currency: 'JPY' })
  await yen.type('128000')
  expect([yen.value.value, yen.input.value]).toEqual([128000, '128,000'])
  const screw = show({ digits: 4 })
  await screw.type('0.0125')
  expect([screw.value.value, screw.input.value]).toEqual([125, '0.0125'])
})

test('a phone shows the number pad, or the keyboard with a minus', () => {
  expect([show(), show({ min: 0 }), show({ min: -100 })].map(({ input }) => input.getAttribute('inputmode'))).toEqual(['decimal', 'decimal', 'text'])
})

test('an assistant fills it like a person: written out, and refused with the same sentence', async () => {
  const { input, value, done, said } = show({ max: 200000 })
  expect(await fill(input, '1234.5')).toBeUndefined()
  expect([value.value, input.value, done]).toEqual([123450, '1,234.50', [123450]])
  await fill(input, '3000')
  expect([input.value, said()]).toEqual(['3,000.00', 'At most 2,000.00 EUR.'])
})

test('a page that does not follow at once takes no text away from somebody who types', async () => {
  const { root } = mount(defineComponent(() => () => h(MoneyInput as Component, { name: 'paid', modelValue: 100 })))
  const input = root.querySelector('input')!
  input.focus()
  await settle(1)
  input.value = '12'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(3)
  expect(input.value).toBe('12')
  input.blur()
  await settle(3)
  expect(input.value).toBe('1.00')
})

test('from right to left an amount and a sum are read as they were typed, and keep their side', async () => {
  const { root } = mount(defineComponent(() => () => h(MoneyInput as Component, { name: 'paid', modelValue: null })))
  const input = root.querySelector('input')!
  input.focus()
  await settle(1)
  input.value = '-2380-2%'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(3)
  expect(root.querySelector('.ui-money-input__result bdi')!.textContent).toBe('-2,332.40')
  for (const file of ['MoneyInput.vue', '../NumberField/NumberField.vue']) {
    const rules = (await Bun.file(new URL(file, import.meta.url)).text()).split('\n').filter((line) => line.startsWith('[dir="rtl"]')).join('\n')
    expect(rules).toContain('unicode-bidi: plaintext;')
    expect(rules).toMatch(/"end"\].*text-align: left;/)
  }
})
