// The page of one order, from the first letter in the form to the truck: what stands there follows the
// record, and every way back leads to what was there before.
import { describe, expect, test } from 'bun:test'
import { nextTick } from 'vue'
import { settle } from '../../../../../scripts/test/mount'
import { key, open, press, read, texts } from '../testing'

const act = (root: ParentNode, name: string): HTMLElement => root.querySelector<HTMLElement>(`[data-page] .ui-action-bar [data-action="${name}"]`)!
/** What the button does; the test's page sends no form by itself. */
async function send(root: ParentNode): Promise<void> {
  root.querySelector('form.draft')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(12)
}

describe('an order that runs', () => {
  test('says when it ships, proves it step by step, and leads to what each step is about', async () => {
    const { root } = await open('/sales/SO-4121')
    expect(read(root.querySelector('.answer h2'))).toBe('Ships on 28 Jan, 9 days late.')
    const chain = read(root.querySelector('.ui-lanes'))
    // The number in the sentence stands whole, as everywhere.
    expect(texts(root, '.answer .record')).toEqual(['PO-3307'])
    expect(root.querySelector('a[href^="tel:"]')?.getAttribute('href')).toBe('tel:+491713920064')
    for (const step of ['8 Lift bench 1500 × 750', 'Saw and laser', 'Lifting column, 650 mm', 'Assembly', 'Truck']) expect(chain).toContain(step)
    expect(texts(root, '.ui-table tbody tr, table tbody tr').some((row) => row.includes('Drawer unit, 4 drawers'))).toBe(true)
  })

  test('other quantities show their date first, and Undo brings the old ones back', async () => {
    const { root, engine } = await open('/sales/SO-4127')
    await press([...root.querySelectorAll<HTMLElement>('button')].find((each) => read(each) === 'Change quantities'))
    const field = document.querySelector<HTMLInputElement>('[name="quantity.0"]')!
    field.value = '30'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(12)
    expect(read(document.querySelector('#change-quantities'))).toContain('It ships on 5 Feb, 8 days late. SO-4139 would be late because of it.')
    document.querySelector('#change-quantities')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(12)
    // More than a day's work: what comes after the first day has production orders of its own.
    expect(engine.context.shown('sales', 'SO-4127').lines).toMatchObject([{ quantity: 30, made: ['MO-2215', 'MO-2219', 'MO-2220'] }])
    expect(engine.context.shown('sales', 'SO-4127').contents).toBe('30 WB-1500')
    await press([...document.querySelectorAll<HTMLElement>('.ui-toast button')].find((each) => read(each) === 'Undo'))
    expect(engine.context.shown('sales', 'SO-4127').lines[0]!.quantity).toBe(6)
  })

  test('more of what the saw has begun is a production order of its own, less is refused before it is sent', async () => {
    const { root, engine } = await open('/sales/SO-4121')
    await press([...root.querySelectorAll<HTMLElement>('button')].find((each) => read(each) === 'Change quantities'))
    const type = async (value: string): Promise<string> => {
      const field = document.querySelector<HTMLInputElement>('[name="quantity.0"]')!
      field.value = value
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await settle(12)
      return read(document.querySelector('#change-quantities'))
    }
    expect(await type('7')).toContain('MO-2207 has been begun. Its quantity stays.')
    expect(await type('10')).toContain('It ships on 1 Feb, 13 days late.')
    document.querySelector('#change-quantities')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(12)
    expect(engine.context.shown('sales', 'SO-4121').lines[0]).toMatchObject({ quantity: 10, made: ['MO-2207', 'MO-2219'] })
  })

  test('a number nobody has says so and leads back to the list', async () => {
    const { root } = await open('/sales/SO-9999')
    expect(read(root.querySelector('main'))).toContain('There is no order SO-9999')
  })
})

describe('a draft', () => {
  test('has the earliest date beside it, is confirmed for the one that was chosen, and is a draft again after Undo', async () => {
    const { root, engine } = await open('/sales/SO-4140')
    expect(read(root.querySelector('.when'))).toBe('Thu 4 Feb3 days after the wish, if 5 parts are ordered today')
    expect(texts(root, '.ui-radio-group label, [role="radiogroup"] label')).toHaveLength(3)
    root.querySelector<HTMLInputElement>('input[type="radio"][value="split"]')!.click()
    await settle(4)
    expect(read(act(root, 'confirmSalesOrder'))).toContain('Confirm for 1 Feb and 4 Feb')
    await send(root)
    expect(engine.context.shown('sales', 'SO-4140').lines.map((line) => line.quantity)).toEqual([3, 6, 3])
    expect(read(root.querySelector('.answer h2'))).toBe('Ships on 1 Feb and 4 Feb, as promised.')
    await press([...document.querySelectorAll<HTMLElement>('.ui-toast button')].find((each) => read(each) === 'Undo'))
    expect(engine.context.shown('sales', 'SO-4140').status).toBe('draft')
    // What followed from it does not follow any more.
    expect(read(document.querySelector('.ui-toast'))).toMatch(/Undone: “SO-4140 confirmed for [^.]+\.”Redo$/)
    expect(act(root, 'confirmSalesOrder')).toBeTruthy()
  })

  test('is refused at the field while a line says no number of pieces; the date before it stays, quiet, and none is on the button', async () => {
    const { root, engine } = await open('/sales/SO-4140')
    expect(read(act(root, 'confirmSalesOrder'))).toContain('Confirm order for 4 Feb')
    const field = root.querySelector<HTMLInputElement>('[name="lines.0.quantity"]')!
    for (const [wrong, said] of [['0', 'Whole pieces, from 1 to 240.'], ['', 'Fill this in.'], ['2.5', 'Whole pieces, from 1 to 240.'], ['241', 'Whole pieces, from 1 to 240.']] as const) {
      field.value = wrong
      field.dispatchEvent(new Event('input', { bubbles: true }))
      field.dispatchEvent(new Event('change', { bubbles: true }))
      await settle(4)
      expect(read(root.querySelector('.when[data-behind]'))).toBe('Thu 4 FebWith the number of pieces the earliest date stands here.')
      expect([root.querySelector('.why')!.hasAttribute('inert'), read(act(root, 'confirmSalesOrder').querySelector('.ui-button__label')!)]).toEqual([true, 'Confirm order'])
      await send(root)
      expect(engine.context.shown('sales', 'SO-4140').status).toBe('draft')
      expect(texts(root, '.ui-lines .ui-field__error')).toEqual([said])
      expect(document.activeElement).toBe(field)
    }
    await press(act(root, 'saveSalesOrder'))
    expect(engine.context.shown('sales', 'SO-4140').contents).toBe('6 WB-2000, 6 PS-6')
    expect(texts(root, '.ui-lines .ui-field__error')).toEqual(['Whole pieces, from 1 to 240.'])
    field.value = '8'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(12)
    expect(texts(root, '.ui-lines .ui-field__error')).toEqual([])
    expect(read(root.querySelector('.when:not([data-behind])'))).toContain('Feb')
  })

  test('is not confirmed for a date that is still being worked out, nor without a price', async () => {
    const { root, engine } = await open('/sales/SO-4140')
    const field = (name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`[name="lines.0.${name}"]`)!
    const type = (name: string, value: string): void => {
      field(name).value = value
      for (const kind of ['input', 'change']) field(name).dispatchEvent(new Event(kind, { bubbles: true }))
    }
    type('quantity', '40')
    await nextTick()
    root.querySelector('form.draft')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await nextTick()
    expect(engine.context.shown('sales', 'SO-4140').status).toBe('draft')
    await settle(12)
    expect(read(root.querySelector('form.draft'))).toContain('The date is being worked out again.')
    type('quantity', '6')
    type('price', '')
    await settle(12)
    await send(root)
    expect(engine.context.shown('sales', 'SO-4140').status).toBe('draft')
    expect(texts(root, '.ui-lines .ui-field__error')).toEqual(['Fill this in.'])
  })

  test('is not confirmed without a date, but can be saved', async () => {
    const { root, engine } = await open('/sales/new?like=SO-4116')
    expect(engine.store.tables.sales).toHaveLength(24)
    expect(root.querySelector<HTMLInputElement>('[name="customer"]')!.value).toBe('Pellwitz Labs')
    await press(act(root, 'saveSalesOrder'))
    expect(engine.context.shown('sales', 'SO-4142')).toMatchObject({ customer: 'pellwitz', contents: '10 PT-1800', status: 'draft' })
    expect(read(root.querySelector('.ui-page-header'))).toContain('SO-4142, Pellwitz Labs')
    await press([...document.querySelectorAll<HTMLElement>('.ui-toast button')].find((each) => read(each) === 'Undo'))
    expect(read(root.querySelector('.ui-page-header'))).toContain('New order')
    expect(root.querySelector<HTMLInputElement>('[name="customer"]')!.value).toBe('Pellwitz Labs')
  })

  test('saved by key it has the date that is only typed yet, and one that cannot be is refused at its field', async () => {
    const { root, engine } = await open('/sales/SO-4140')
    const wanted = root.querySelector<HTMLInputElement>('[name="wanted"]')!
    const type = async (value: string): Promise<void> => {
      wanted.focus()
      wanted.value = value
      wanted.dispatchEvent(new Event('input', { bubbles: true }))
      await key('s', { code: 'KeyS', ctrlKey: true })
    }
    await type('08/02/2027')
    expect(engine.context.shown('sales', 'SO-4140').wanted).toStartWith('2027-02-08')
    await type('99/99')
    expect(engine.context.shown('sales', 'SO-4140').wanted).toStartWith('2027-02-08')
    expect(document.activeElement).toBe(wanted)
    expect(wanted.closest('.ui-field')!.querySelector('.ui-field__error')).toBeTruthy()
  })

  test('sent twice before its page is there, a new one is one order', async () => {
    const { root, engine } = await open('/sales/new?like=SO-4116')
    const before = engine.store.tables.sales.length
    engine.show('slow')
    act(root, 'saveSalesOrder').click()
    await new Promise((resolve) => setTimeout(resolve, 2600))
    expect(engine.store.tables.sales).toHaveLength(before + 1)
    const reference = root.querySelector<HTMLInputElement>('[name="reference"]')!
    reference.value = '4711'
    reference.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(2)
    act(root, 'saveSalesOrder').click()
    await new Promise((resolve) => setTimeout(resolve, 2600))
    expect(engine.store.tables.sales).toHaveLength(before + 1)
  }, 10_000)

  test('saved as a new one, what is written after it is asked for before it is lost', async () => {
    const { root, router } = await open('/sales/new?like=SO-4116')
    await press(act(root, 'saveSalesOrder'))
    expect(router.currentRoute.value.path).toBe('/sales/SO-4142')
    const reference = root.querySelector<HTMLInputElement>('[name="reference"]')!
    reference.value = '4711'
    reference.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(2)
    void router.push('/stock')
    await settle(12)
    expect(router.currentRoute.value.path).toBe('/sales/SO-4142')
    expect(texts(document, 'dialog[open], [role="dialog"]').join(' ')).toContain('SO-4142')
  })

  test('confirmed by somebody else, what was being written goes into a new order and is not lost', async () => {
    const { root, engine, router } = await open('/sales/SO-4140')
    const reference = (): HTMLInputElement => root.querySelector<HTMLInputElement>('[name="reference"]')!
    reference().value = '4711'
    reference().dispatchEvent(new Event('input', { bubbles: true }))
    await settle(2)
    await engine.fetch('/api/v1/calls/confirmSalesOrder?id=SO-4140', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ choice: 'all' }) })
    await settle(12)
    expect(read(root.querySelector('.answer h2'))).toStartWith('Ships on 4 Feb')
    const banner = root.querySelector<HTMLElement>('.ui-banner')!
    expect(read(banner)).toContain('SO-4140')
    await press(banner.querySelector('button'))
    expect(router.currentRoute.value.path).toBe('/sales/new')
    expect(reference().value).toBe('4711')
  })

  test('keeps the number the customer gave it, and one that is ordered again has none yet', async () => {
    const { root, engine, go } = await open('/sales/SO-4140')
    const field = (): HTMLInputElement => root.querySelector<HTMLInputElement>('[name="reference"]')!
    expect(field().value).toBe('4500018701')
    field().value = ' 4500018999 '
    field().dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    await press(act(root, 'saveSalesOrder'))
    expect(engine.context.shown('sales', 'SO-4140').reference).toBe('4500018999')
    await press([...document.querySelectorAll<HTMLElement>('.ui-toast button')].find((each) => read(each) === 'Undo'))
    expect(engine.context.shown('sales', 'SO-4140').reference).toBe('4500018701')
    await go('/sales/new?like=SO-4116')
    expect(field().value).toBe('')
  })

  test('without a customer or an item it says what is missing', async () => {
    const { root, engine } = await open('/sales/new')
    await press(act(root, 'saveSalesOrder'))
    expect(read(root.querySelector('form.draft'))).toContain('Choose a customer.')
    expect(engine.store.tables.sales).toHaveLength(24)
    expect(read(root.querySelector('.first'))).toBe('Add an item to see the earliest date.')
  })
})
