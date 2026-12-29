// LineItems mounted: a line is written by keyboard as on a sheet, nothing is lost by a slip, and what is
// wrong stands at its field and stays with its line.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, reactive, ref, type Component } from 'vue'
import { key, mount, pressAway, settle } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import { TestResizeObserver } from '../../../scripts/test/resize'
import { toasts } from '../../Toast/toast'
import { provideUndo } from '../../undo'
import { labelOf } from '../LiveForm/controls'
import LineItems, { type Line, type LineOption, type Tax } from './LineItems.vue'

usePopovers()

const units = [{ value: 'pcs', label: 'pcs' }, { value: 'h', label: 'h' }]
const taxes: Tax[] = [{ value: 'full', label: '19 %', rate: 19 }, { value: 'reduced', label: '7 %', rate: 7 }]
const items: LineOption[] = [
  { value: 'DU-4', label: 'Drawer unit, 4 drawers', hint: 'DU-4', unit: 'pcs', price: 18900, tax: 'full' },
  { value: 'AS', label: 'Assembly', hint: 'AS', unit: 'h', price: 6800, tax: 'full' },
]
const two = (): Line[] => [
  { id: 'posters', text: 'Posters', quantity: 800, unit: 'pcs', price: 170, tax: 'full' },
  { id: 'books', text: 'Books', quantity: 3, unit: 'pcs', price: 1450, tax: 'reduced' },
]

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
function show(props: Record<string, unknown> = {}, history = true) {
  const lines = ref<Line[]>((props['modelValue'] as Line[] | undefined) ?? two())
  const more = ref<Record<string, unknown>>({})
  const { root } = mount(defineComponent(() => {
    if (history) provideUndo()
    return () => h('form', [h(LineItems as Component, { units, taxes, ...props, ...more.value, modelValue: lines.value, 'onUpdate:modelValue': (next: Line[]) => (lines.value = next) })])
  }))
  const field = (name: string): Control => root.querySelector<Control>(`[name="lines.${name}"]`)!
  return {
    root, lines, more, field,
    blank: () => root.querySelector<HTMLTextAreaElement>('[data-blank] :is(textarea, input)')!,
    /** Where the focus is, as the name of the field. */
    at: () => (document.activeElement as Control).name || (document.activeElement?.closest('[data-blank]') ? 'blank' : document.activeElement!.tagName),
    texts: () => lines.value.map(({ text }) => text),
    amounts: () => [...root.querySelectorAll('.ui-line-row__amount')].map((cell) => cell.textContent),
    totals: () => [...root.querySelectorAll('.ui-line-totals dd')].map((cell) => cell.textContent!.trim()),
    async type(control: Control, text: string) {
      control.focus()
      await settle(1)
      control.value = text
      control.dispatchEvent(new Event('input', { bubbles: true }))
      await settle(1)
    },
    async press(name: string, init: KeyboardEventInit = {}) {
      key(document.activeElement!, name, init)
      await settle(2)
    },
    async paste(text: string, html = '') {
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.assign(event, { clipboardData: { getData: (type: string) => (type === 'text/html' ? html : text) } })
      document.activeElement!.dispatchEvent(event)
      await settle(3)
      return event.defaultPrevented
    },
  }
}
afterEach(() => toasts.splice(0))

test('the amounts and the total follow every key', async () => {
  const { type, field, amounts, totals } = show()
  expect(amounts()).toEqual(['1,360.00', '43.50'])
  expect(totals()).toEqual(['1,403.50', '258.40', '3.05', '1,664.95'])
  await type(field('0.quantity'), '1000')
  expect([amounts()[0], totals().at(-1)]).toEqual(['1,700.00', '2,069.55'])
  await type(field('0.price'), '')
  expect([amounts()[0], totals().at(-1)]).toEqual(['No price', '46.55'])
})

test('the first letter in the empty row makes a line, in the same field, and there is a new empty row', async () => {
  const { blank, type, lines, at, field } = show()
  const written = blank()
  await type(written, 'F')
  expect(lines.value[2]).toMatchObject({ text: 'F', quantity: 1, price: null, unit: 'pcs', tax: 'reduced' })
  expect([document.activeElement === written, at()]).toEqual([true, 'lines.2.text'])
  await type(written, 'Flyers')
  expect(lines.value).toHaveLength(3)
  expect(lines.value[2]!.text).toBe('Flyers')
  expect(blank()).not.toBe(written)
  expect(field('2.price').required).toBe(true)
  expect(blank().required).toBe(false)
})

test('Enter goes down its column and from the last line to the empty row; the arrows leave a number', async () => {
  const { field, press, at } = show()
  field('0.price').focus()
  await press('Enter')
  expect(at()).toBe('lines.1.price')
  await press('ArrowUp')
  expect(at()).toBe('lines.0.price')
  await press('ArrowDown')
  await press('Enter')
  expect(at()).toBe('blank')
  await press('Enter')
  expect(at()).toBe('blank')
  await press('ArrowUp')
  expect(at()).toBe('lines.1.text')
  await press('Enter', { shiftKey: true })
  expect(at()).toBe('lines.1.text')
})

test('Escape puts back what stood there', async () => {
  const { field, type, press, lines } = show()
  await type(field('0.quantity'), '12')
  await press('Escape')
  expect(lines.value[0]!.quantity).toBe(800)
})

test('a line that is deleted comes back where it was, from its field and from the toast', async () => {
  for (const history of [true, false]) {
    const { field, press, texts, at, root } = show({}, history)
    field('0.price').focus()
    await press('Backspace', { ctrlKey: true })
    expect([texts(), at()]).toEqual([['Books'], 'lines.0.price'])
    await press('z', { ctrlKey: true })
    expect(texts()).toEqual(['Posters', 'Books'])
    root.querySelectorAll<HTMLElement>('.ui-line-row__remove')[1]!.click()
    await settle()
    expect(texts()).toEqual(['Posters'])
    toasts.at(-1)!.action!.run()
    await settle()
    expect(texts()).toEqual(['Posters', 'Books'])
    toasts.splice(0)
  }
})

test('a cell that was typed over comes back, one step per cell, and goes there again', async () => {
  const { field, press, type, at, lines } = show()
  const cells = () => lines.value.map(({ quantity, price }) => [quantity, price])
  await type(field('0.quantity'), '2')
  await type(field('0.quantity'), '2000')
  await press('Enter')
  await type(field('1.price'), '9')
  await press('Enter')
  expect(cells()).toEqual([[2000, 170], [3, 900]])
  await press('z', { ctrlKey: true })
  expect([cells(), at()]).toEqual([[[2000, 170], [3, 1450]], 'lines.1.price'])
  await press('z', { ctrlKey: true })
  expect([cells(), at()]).toEqual([[[800, 170], [3, 1450]], 'lines.0.quantity'])
  await press('z', { ctrlKey: true })
  await press('z', { ctrlKey: true, shiftKey: true })
  await press('y', { ctrlKey: true })
  expect(cells()).toEqual([[2000, 170], [3, 900]])
  expect(toasts).toHaveLength(0)
})

test('letters that were just typed are the browser\'s to take back, not the lines\'', async () => {
  const { field, press, type, texts, lines } = show()
  field('1.price').focus()
  await press('Backspace', { ctrlKey: true })
  await type(field('0.quantity'), '9')
  await press('z', { ctrlKey: true })
  expect([texts(), lines.value[0]!.quantity]).toEqual([['Posters'], 9])
})

test('a line that was added, doubled or moved by key goes back by key, without a toast', async () => {
  const { field, press, texts, at, blank, type } = show()
  field('0.price').focus()
  await press('d', { ctrlKey: true })
  await press('z', { ctrlKey: true })
  expect([texts(), at()]).toEqual([['Posters', 'Books'], 'lines.0.price'])
  await press('ArrowDown', { altKey: true })
  expect(texts()).toEqual(['Books', 'Posters'])
  await press('z', { ctrlKey: true })
  expect([texts(), at()]).toEqual([['Posters', 'Books'], 'lines.0.price'])
  await type(blank(), 'Flyers')
  await press('Enter')
  await press('z', { ctrlKey: true })
  expect([texts(), at()]).toEqual([['Posters', 'Books'], 'blank'])
  await press('z', { ctrlKey: true, shiftKey: true })
  expect([texts(), at()]).toEqual([['Posters', 'Books', 'Flyers'], 'lines.2.text'])
  expect(toasts).toHaveLength(0)
})

test('a line that was emptied and went comes back with its words', async () => {
  const { field, press, type, texts, lines } = show({ modelValue: [two()[0]!, { id: 'note', text: 'By hand', quantity: 1, price: null }] })
  await type(field('1.text'), '')
  field('0.text').focus()
  await settle(2)
  expect(texts()).toEqual(['Posters'])
  await press('z', { ctrlKey: true })
  expect(lines.value[1]).toMatchObject({ id: 'note', text: 'By hand' })
})

test('a deleted line goes back into its own paper only', async () => {
  for (const history of [true, false]) {
    const { field, press, texts, lines } = show({}, history)
    field('0.price').focus()
    await press('Backspace', { ctrlKey: true })
    lines.value = [{ id: 'other', text: 'Another invoice', quantity: 1, price: 100 }]
    await settle()
    toasts.at(-1)!.action!.run()
    await settle()
    expect(texts()).toEqual(['Another invoice'])
    await press('z', { ctrlKey: true })
    expect(texts()).toEqual(['Another invoice'])
    toasts.splice(0)
  }
})

test('two invoices without a line are two papers when the page says so', async () => {
  const { blank, paste, lines, more } = show({ modelValue: [], of: 'A' })
  blank().focus()
  await paste('Posters\t800\nBooks\t3')
  toasts.at(-1)!.action!.run()
  await settle()
  expect(lines.value).toEqual([])
  const again = blank()
  more.value = { of: 'B' }
  await settle()
  again.focus()
  key(again, 'z', { ctrlKey: true, shiftKey: true })
  await settle(2)
  expect(lines.value).toEqual([])
})

test('a double click on the bin deletes one line; the next bin has the focus, never a field', async () => {
  const { root, texts } = show()
  const bin = () => root.querySelector<HTMLElement>('[data-remove]')!
  bin().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await settle()
  bin().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
  await settle()
  expect([texts(), document.activeElement === bin()]).toEqual([['Books'], true])
  bin().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  await settle()
  expect([texts(), document.activeElement?.getAttribute('role')]).toEqual([[], 'group'])
})

test('Ctrl and Backspace in the words deletes the words, not the line', async () => {
  const { field, press, texts } = show()
  const words = field('0.text') as HTMLTextAreaElement
  words.focus()
  words.setSelectionRange(7, 7)
  await press('Backspace', { ctrlKey: true })
  expect(texts()).toEqual(['Posters', 'Books'])
})

test('Alt and the arrows move the line, and the focus goes along', async () => {
  const { field, press, texts, at } = show()
  field('1.price').focus()
  await press('ArrowUp', { altKey: true })
  expect([texts(), at()]).toEqual([['Books', 'Posters'], 'lines.0.price'])
  await press('ArrowUp', { altKey: true })
  expect(texts()).toEqual(['Books', 'Posters'])
})

test('a line under this one, and this one once more, without the mouse', async () => {
  const { field, press, texts, at, lines } = show()
  field('0.price').focus()
  await press('d', { ctrlKey: true })
  expect([texts(), at()]).toEqual([['Posters', 'Posters', 'Books'], 'lines.1.price'])
  expect(new Set(lines.value.map(({ id }) => id)).size).toBe(3)
  await press('Enter', { altKey: true })
  expect([texts(), at()]).toEqual([['Posters', 'Posters', '', 'Books'], 'lines.2.text'])
})

test('a line nobody wrote anything in goes when it is left', async () => {
  const { blank, type, field, texts } = show()
  const written = blank()
  await type(written, 'F')
  await type(written, '')
  expect(texts()).toHaveLength(3)
  field('0.text').focus()
  await settle()
  expect(texts()).toEqual(['Posters', 'Books'])
})

test('a table is pasted into the empty row; what cannot be read is empty, marked and in the focus', async () => {
  const { blank, paste, lines, at, root, press } = show()
  blank().focus()
  expect(await paste('Text\tQuantity\tPrice\nFlyers\t250\t0.31\nDelivery\tca. 1\t35.00\n')).toBe(true)
  expect(lines.value.slice(2)).toMatchObject([{ text: 'Flyers', quantity: 250, price: 31 }, { text: 'Delivery', quantity: null, price: 3500 }])
  expect(at()).toBe('lines.3.quantity')
  expect(root.querySelector('[data-line]:nth-child(4) .ui-field__error')!.textContent).toContain('ca. 1')
  await press('z', { ctrlKey: true })
  expect(lines.value).toEqual(two())
})

test('a paste is taken back without what was put right since, and with the marks it brought', async () => {
  const { field, paste, type, lines, root } = show()
  field('0.text').focus()
  await paste('Posters A1\t900\t12 USD')
  expect(toasts.at(-1)!.message).toBe('1 line pasted, 1 cell to check')
  expect(root.textContent).toContain('“12 USD” cannot be read here.')
  await type(field('0.quantity'), '950')
  toasts.at(-1)!.action!.run()
  await settle()
  expect(lines.value[0]).toMatchObject({ text: 'Posters', quantity: 950, price: 170 })
  expect(root.textContent).not.toContain('cannot be read here')
})

test('a column that nothing here can read is named in the toast, unless it is what the row comes to', async () => {
  const { blank, paste, lines } = show()
  blank().focus()
  await paste('Flyers\t250\tsoon')
  expect([lines.value.at(-1)!.price, toasts.at(-1)!.message]).toEqual([null, '1 line pasted, left out: soon'])
  blank().focus()
  await paste('Cards\t10\t2.00\t19 %\t20.00')
  expect(toasts.at(-1)!.message).toBe('1 line pasted')
})

test('a row that is taken for the heads is named in the toast', async () => {
  const { blank, paste, texts } = show()
  blank().focus()
  await paste('What\tHow many\tEach\nFlyers\t250\t0.22')
  expect(texts()).toEqual(['Posters', 'Books', 'Flyers'])
  expect(toasts.at(-1)!.message).toBe('1 line pasted, first row read as the heads: What, How many, Each')
})

test('a discount shows every decimal it is worked out with', async () => {
  const { blank, paste, field, amounts, lines } = show({ modelValue: [], discounts: true })
  blank().focus()
  await paste('Text\tQuantity\tPrice\tDiscount\nSigns\t1\t10000\t1.234%')
  expect(lines.value[0]!.discount).toBe(1.234)
  expect([field('0.discount').value, amounts()[0]]).toEqual(['1.234', '9,876.60'])
})

test('a line that was put in stays with its quantity, though nothing else is written yet', async () => {
  const { field, press, at, type, lines } = show()
  field('0.text').focus()
  await press('Enter', { altKey: true })
  expect(at()).toBe('lines.1.text')
  await type(field('1.quantity'), '250')
  field('2.price').focus()
  await settle(2)
  expect(lines.value.map(({ quantity }) => quantity)).toEqual([800, 250, 3])
})

test('another width waits until the field is left: nothing typed there is lost, and the focus goes along', async () => {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  try {
    const { root, field, type, at } = show()
    await type(field('0.price'), '1.2*')
    const was = field('0.price')
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 358 })
    TestResizeObserver.reportAll()
    await settle()
    expect([field('0.price') === was, was.value]).toEqual([true, '1.2*'])
    field('0.quantity').focus()
    await settle(2)
    expect([root.querySelectorAll('.ui-line-row').length, root.querySelector<HTMLElement>('.ui-line-card')!.dataset['open'], at()]).toEqual([0, 'true', 'lines.0.quantity'])
  } finally {
    Object.defineProperty(Element.prototype, 'clientWidth', own)
  }
})

test('a gap in a column of prices passes over a line: nothing moves up to the wrong one', async () => {
  const { field, paste, lines } = show({ modelValue: [...two(), { id: 'cards', text: 'Cards', quantity: 1, unit: 'pcs', price: 500, tax: 'full' }] })
  field('0.price').focus()
  await paste('10.00\n\n30.00\n')
  expect(lines.value.map(({ price }) => price)).toEqual([1000, 1450, 3000])
})

test('a price in another currency is empty and marked, like one that is typed', async () => {
  const { blank, paste, lines, root } = show()
  blank().focus()
  await paste('Printing\t2\tpcs\t$125.00')
  expect(lines.value.at(-1)).toMatchObject({ text: 'Printing', quantity: 2, price: null })
  expect(root.textContent).toContain('“$125.00” cannot be read here.')
})

test('what was pasted while a catalogue took its time lands on no other invoice, and on none that is locked by now', async () => {
  let answer = (): void => undefined
  const search = () => new Promise((resolve) => { answer = () => resolve({ options: items }) })
  const { blank, paste, lines, more } = show({ search })
  blank().focus()
  await paste('Drawer unit, 4 drawers\t2')
  lines.value = [{ id: 'other', text: 'Another invoice', quantity: 1, price: 100 }]
  await settle(2)
  answer(); await settle(3)
  expect(lines.value.map(({ text }) => text)).toEqual(['Another invoice'])
  expect(toasts.length).toBe(0)
  blank().focus()
  await paste('Assembly\t2')
  more.value = { readonly: true }
  await settle(2)
  answer(); await settle(3)
  expect(lines.value.length).toBe(1)
})

test('what was written while a catalogue took its time stays: the pasted rows go in before it', async () => {
  let answer = (): void => undefined
  const search = () => new Promise((resolve) => { answer = () => resolve({ options: items }) })
  const { blank, paste, type, texts, lines, field } = show({ search })
  blank().focus()
  await paste('Assembly\t2')
  await type(blank(), 'Freight')
  await type(field('2.price'), '90')
  answer(); await settle(3)
  expect(texts()).toEqual(['Posters', 'Books', 'Assembly', 'Freight'])
  expect(lines.value.at(-1)).toMatchObject({ quantity: 1, price: 9000 })
})

test('Ctrl Enter is the page\'s: it takes no article that is only highlighted', async () => {
  const { blank, type, press, lines } = show({ items })
  await type(blank(), 'Drawer')
  await settle()
  await press('ArrowDown')
  await press('Enter', { ctrlKey: true })
  expect(lines.value[2]).toMatchObject({ text: 'Drawer', price: null })
  await press('Enter')
  expect(lines.value[2]).toMatchObject({ item: 'DU-4', price: 18900 })
})

test('what was taken back on one paper is not done again on another', async () => {
  let history: ReturnType<typeof provideUndo> | undefined
  const lines = ref<Line[]>(two())
  const { root } = mount(defineComponent(() => {
    history = provideUndo()
    return () => h(LineItems as Component, { units, taxes, 'modelValue': lines.value, 'onUpdate:modelValue': (next: Line[]) => (lines.value = next) })
  }))
  root.querySelector<HTMLTextAreaElement>('[data-blank] textarea')!.focus()
  const event = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: (type: string) => (type === 'text/html' ? '' : 'Flyers\t250') } })
  document.activeElement!.dispatchEvent(event)
  await settle(3)
  expect(lines.value.length).toBe(3)
  await history!.undo(); await settle(2)
  expect(lines.value.length).toBe(2)
  lines.value = [{ id: 'other', text: 'Another invoice', quantity: 1, price: 100 }]
  await settle(2)
  await history!.redo(); await settle(2)
  expect(lines.value.map(({ text }) => text)).toEqual(['Another invoice'])
})

test('what the total does not hold is said under it and in the line, also to whoever goes there, but not of a line just begun', async () => {
  const { root, field, lines, blank, type, amounts } = show({ modelValue: [...two(), { id: 'cards', text: 'Envelopes', quantity: 120, unit: 'pcs', price: null, tax: 'full' }] })
  const missing = () => [...root.querySelectorAll('.ui-line-totals__missing')].map((each) => each.textContent)
  expect(missing()).toEqual(['Not in the total: 1 line without an amount'])
  expect(amounts()).toEqual(['1,360.00', '43.50', 'No price'])
  field('2.price').focus()
  await settle(1)
  expect(missing()).toEqual(['Not in the total: 1 line without an amount'])
  await type(blank(), 'Courier')
  field('3.price').focus()
  await settle(1)
  expect(missing()).toEqual(['Not in the total: 1 line without an amount'])
  expect(amounts()[3]).toBe('')
  field('0.price').focus()
  await settle(1)
  expect(missing()).toEqual(['Not in the total: 2 lines without an amount'])
  lines.value = [{ id: 'old', text: 'From last year', quantity: 1, unit: 'pcs', price: 10000, tax: 'gone' }]
  await settle(1)
  expect(missing()).toEqual(['No VAT added for 1 line: its rate is missing'])
  expect(root.textContent).toContain('“gone” is not in the list.')
  expect(field('0.tax').required).toBe(true)
})

test('articles that could not be read are said, and the words are written all the same', async () => {
  const { blank, type, press, root, lines, at } = show({ search: () => Promise.reject(new Error('unreachable')) })
  await type(blank(), 'draw')
  await new Promise((resolve) => setTimeout(resolve, 200))
  await settle(2)
  const panel = () => root.ownerDocument.querySelector('.ui-option-list__failed')
  expect(panel()?.textContent).toContain('Retry')
  await press('Enter')
  expect([lines.value.at(-1)!.text, at()]).toEqual(['draw', 'blank'])
})

test('a column of numbers goes over the lines that are there and on into new ones; a word is only pasted', async () => {
  const { field, paste, lines } = show()
  field('1.price').focus()
  await paste('12.00\n8.50\n')
  expect(lines.value.map(({ price }) => price)).toEqual([170, 1200, 850])
  field('0.text').focus()
  expect(await paste('and more')).toBe(false)
})

test('the field of an article says its number, and the price stands on the line alone', () => {
  const { root } = show({ items, itemsOnly: true, modelValue: [{ id: '1', item: 'DU-4', text: 'Drawer unit, 4 drawers', quantity: 2, price: 17500 }] })
  expect(root.querySelector('[data-line] .ui-combobox__hint')!.textContent).toBe('DU-4')
})

test('an article brings its price, and the quantity is next', async () => {
  const { blank, type, press, lines, at, root } = show({ items })
  await type(blank(), 'draw')
  await settle()
  // Each for itself: on a phone the number stands under the words and the price alone at the end.
  const texts = (part: string) => [...root.querySelectorAll(`.ui-option-list__${part}`)].map((element) => element.textContent)
  expect([texts('hint'), texts('detail')]).toEqual([['DU-4'], ['189.00']])
  await press('ArrowDown')
  await press('Enter')
  expect(lines.value[2]).toMatchObject({ item: 'DU-4', text: 'Drawer unit, 4 drawers', price: 18900, tax: 'full', quantity: 1 })
  expect(at()).toBe('lines.2.quantity')
})

test('what was typed stays words: Enter takes no article nobody pointed at', async () => {
  const { blank, type, press, lines } = show({ items })
  await type(blank(), 'Drawer')
  await settle()
  await press('Enter')
  expect(lines.value[2]!.text).toBe('Drawer')
  expect(lines.value[2]!.item ?? null).toBe(null)
})

test('an error stands at its field, stays with its line when others go, and goes with the next key', async () => {
  const { more, root, field, type, press } = show()
  const said = (): (string | undefined)[] => [...root.querySelectorAll('.ui-field__error')].map((error) => error.textContent!.trim())
  more.value = { errors: { 'lines.1.quantity': 'at most 2 left', customer: 'missing' } }
  await settle()
  expect(said()).toEqual(['At most 2 left.'])
  expect(field('1.quantity').getAttribute('aria-invalid')).toBe('true')
  field('0.price').focus()
  await press('Backspace', { ctrlKey: true })
  expect([said(), field('0.quantity').getAttribute('aria-invalid')]).toEqual([['At most 2 left.'], 'true'])
  await type(field('0.quantity'), '2')
  expect(said()).toEqual([])
})

test('errors of useSubmit, one object that shrinks: after a line went, the others keep theirs', async () => {
  const three = [...two(), { id: 'cards', text: 'Cards', quantity: 1, unit: 'pcs', price: 100, tax: 'full' }]
  const errors = reactive<Record<string, string>>({ 'lines.0.price': 'too low', 'lines.1.price': 'too high', customer: 'missing' })
  const { root, field, press, type } = show({ modelValue: three, errors })
  const said = (): string[] => [...root.querySelectorAll('.ui-field__error')].map((error) => `${error.closest<HTMLElement>('[data-line]')!.dataset['line']}: ${error.textContent!.trim()}`)
  expect(said()).toEqual(['posters: Too low.', 'books: Too high.'])
  field('0.price').focus()
  await press('Backspace', { ctrlKey: true })
  // The books are the first line now; useSubmit takes away what stands under the name of the field.
  await type(field('0.price'), '9')
  delete errors['lines.0.price']
  await settle()
  expect(said()).toEqual([])
})

test('a discount says what it is taken off, and starts at its value', async () => {
  const { root, type, field, at, totals, lines } = show({ extras: ['text', 'discount'] })
  ;[...root.querySelectorAll<HTMLButtonElement>('.ui-lines__extras button')].at(-1)!.click()
  await settle()
  expect(at()).toBe('lines.2.discount')
  await type(field('2.discount'), '10')
  expect(root.querySelector('.ui-line-row__above')!.textContent).toBe('of 1,403.50')
  expect(totals()[0]).toBe('1,263.15')
  const kind = root.querySelector<HTMLSelectElement>('.ui-line-off__kind select')!
  kind.value = 'amount'
  kind.dispatchEvent(new Event('change', { bubbles: true }))
  await settle()
  expect(lines.value[2]).toMatchObject({ discount: null, price: null })
  await type(field('2.price'), '3.50')
  expect(totals()[0]).toBe('1,400.00')
  // Above everything it would take off nothing, and the total would keep quiet about it.
  lines.value = [lines.value[2]!, ...lines.value.slice(0, 2)]
  await settle(1)
  expect(root.querySelector('[data-kind="discount"]')!.textContent).toContain('Nothing above it to take this off.')
  expect(root.textContent).toContain('Not in the total: 1 line without an amount')
  expect(root.querySelector('form')!.checkValidity()).toBe(false)
})

test('to read it is a table without a field', () => {
  const { root, totals } = show({ readonly: true, modelValue: [...two(), { id: 'd', kind: 'discount', text: '', discount: 10 }] })
  expect(root.querySelectorAll('input, select, textarea, button')).toHaveLength(0)
  expect([...root.querySelectorAll('tbody tr')].map((row) => [...row.querySelectorAll('td:not([data-field="text"])')].map((cell) => cell.textContent))).toEqual([
    ['1', '800', 'pcs', '1.70', '19 %', '1,360.00'], ['2', '3', 'pcs', '14.50', '7 %', '43.50'], ['', '10\u00a0% of 1,403.50', '-140.35'],
  ])
  expect(totals()[0]).toBe('1,263.15')
  // On a phone only the words and the amount have a place: the bars stand in that of the words.
  const waiting = show({ readonly: true, loading: true, modelValue: [] })
  expect([...waiting.root.querySelectorAll('.ui-skeleton')].map((bar) => bar.parentElement!.dataset['field'])).toEqual(['text', 'text', 'text'])
})

test('printed, also while it can be edited, it is the table to read', async () => {
  const { root, more } = show()
  // A button that calls `print()` holds the script: the page is taken before Vue would draw again.
  window.dispatchEvent(new Event('beforeprint'))
  expect([...root.querySelectorAll('.ui-lines__paper tbody tr')].map((row) => row.querySelector('[data-field="amount"]')!.textContent)).toEqual(['1,360.00', '43.50'])
  window.dispatchEvent(new Event('afterprint'))
  expect(root.querySelector('.ui-lines__paper')).toBe(null)
  more.value = { loading: true }
  await settle()
  window.dispatchEvent(new Event('beforeprint'))
  // Never "Total 0.00" for lines that have not come yet.
  expect([root.querySelector('.ui-lines__paper')!.getAttribute('aria-busy'), root.querySelector('.ui-lines__paper .ui-line-totals')]).toEqual(['true', null])
})

test('in cards: what is wrong opens the first line, and nothing opens while it is put right', async () => {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 358 })
  try {
    const { root, more, field, type, at } = show()
    await settle()
    const cards = () => [...root.querySelectorAll<HTMLElement>('.ui-line-card')]
    more.value = { errors: { 'lines.0.price': 'too low', 'lines.1.quantity': 'at most 2 left' } }
    await settle()
    expect([cards()[0]!.dataset['open'], cards()[1]!.querySelector('.ui-line-card__wrong')!.textContent]).toEqual(['true', 'Quantity: at most 2 left'])
    await type(field('0.price'), '2')
    more.value = { errors: { 'lines.1.quantity': 'at most 2 left' } }
    await settle()
    expect([cards()[0]!.dataset['open'], at()]).toEqual(['true', 'lines.0.price'])
  } finally {
    Object.defineProperty(Element.prototype, 'clientWidth', own)
  }
})

test('where there is no room a line is a card: read at rest, its fields at a press, opened by what is missing', async () => {
  const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 358 })
  try {
    const { root, press, at, field, blank, type } = show({ modelValue: [{ ...two()[0]!, price: null }, two()[1]!] })
    await settle()
    const cards = () => [...root.querySelectorAll<HTMLElement>('.ui-line-card')]
    expect([cards().length, cards()[1]!.querySelector('.ui-line-card__main')!.textContent!.replaceAll('\u00a0', ' ')]).toEqual([3, 'Books43.503 pcs at 14.507 %'])
    expect(cards().map((card) => card.querySelector<HTMLElement>('.ui-line-card__fields')!.hidden)).toEqual([true, true, false])
    cards()[1]!.querySelector<HTMLElement>('.ui-line-card__main')!.click()
    await settle()
    expect([cards()[1]!.dataset['open'], cards()[1]!.querySelector<HTMLElement>('.ui-line-card__main')!.hidden]).toEqual(['true', true])
    // One more without the keyboard, and the arrows count here, where minus and plus stand beside the number.
    cards()[1]!.querySelectorAll<HTMLElement>('[data-cell="quantity"] button')[1]!.click()
    await settle()
    field('1.quantity').focus()
    await press('ArrowUp')
    expect([field('1.quantity').value, at()]).toEqual(['5', 'lines.1.quantity'])
    // Enter goes from field to field, and after the last to the next line.
    field('1.price').focus()
    await press('Enter')
    expect(at()).toBe('lines.1.tax')
    await press('Enter')
    expect([at(), cards()[1]!.dataset['open']]).toEqual(['blank', undefined])
    await type(blank(), 'F')
    expect([at(), cards()[2]!.dataset['open']]).toEqual(['lines.2.text', 'true'])
    root.querySelector('form')!.reportValidity()
    await settle()
    expect([cards()[0]!.dataset['open'], at()]).toEqual(['true', 'lines.0.price'])
  } finally {
    Object.defineProperty(Element.prototype, 'clientWidth', own)
  }
})

test('what the total lacks is said once the press that left the lines has landed: under it Save would move away', async () => {
  const { root, blank, type, lines } = show()
  const missing = () => root.querySelector('.ui-line-totals__missing')?.textContent
  await type(blank(), 'Bell')
  expect([lines.value.length, missing()]).toEqual([3, undefined])
  await pressAway(root, () => expect(missing()).toBeUndefined())
  expect(missing()).toBe('Not in the total: 1 line without an amount')
})

test('a form finds the lines by their name, and they are called what the page calls them', () => {
  const { root } = show({ label: 'Lines of the invoice' })
  expect(labelOf(root, 'lines')).toBe('Lines of the invoice')
})
