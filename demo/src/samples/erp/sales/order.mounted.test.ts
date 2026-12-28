// The page of one order, from the first letter in the form to the truck: what stands there follows the
// record, and every way back leads to what was there before.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../../testing'
import type { Tables } from '../data/model'
import type { Shown } from '../world/calls'

type Open = OpenSample<Tables, Shown>
const open = (path: string, options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('erp', path, options)
const read = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const texts = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map(read)
const act = (root: ParentNode, name: string): HTMLElement => root.querySelector<HTMLElement>(`[data-page] .ui-action-bar [data-action="${name}"]`)!
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(12)
}
/** What the button does; the test's page sends no form by itself. */
async function send(root: ParentNode): Promise<void> {
  root.querySelector('form.draft')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(12)
}

describe('an order that runs', () => {
  test('says when it ships, proves it step by step, and leads to what each step is about', async () => {
    const { root } = await open('/sales/SO-4121')
    expect(read(root.querySelector('.answer h2'))).toBe('Ships on 28 Jan, 7 days late.')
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
    expect(read(document.querySelector('#change-quantities'))).toContain('It ships on 4 Feb, 5 days late. SO-4139 would be late because of it.')
    document.querySelector('#change-quantities')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(12)
    expect(engine.context.shown('sales', 'SO-4127').lines[0]!.quantity).toBe(30)
    await press([...document.querySelectorAll<HTMLElement>('.ui-toast button')].find((each) => read(each) === 'Undo'))
    expect(engine.context.shown('sales', 'SO-4127').lines[0]!.quantity).toBe(6)
  })

  test('a number nobody has says so and leads back to the list', async () => {
    const { root } = await open('/sales/SO-9999')
    expect(read(root.querySelector('main'))).toContain('There is no order SO-9999')
  })
})

describe('a draft', () => {
  test('has the earliest date beside it, is confirmed for the one that was chosen, and is a draft again after Undo', async () => {
    const { root, engine } = await open('/sales/SO-4140')
    expect(read(root.querySelector('.when'))).toBe('Thu 4 Feb3 working days after the wish')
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
    expect(read(document.querySelector('.ui-toast'))).toMatch(/^Undone: SO-4140 confirmed for [^.]+\.Redo$/)
    expect(act(root, 'confirmSalesOrder')).toBeTruthy()
  })

  test('is not confirmed without a date, but can be saved', async () => {
    const { root, engine } = await open('/sales/new?like=SO-4116')
    expect(engine.store.tables.sales).toHaveLength(15)
    expect(root.querySelector<HTMLInputElement>('[name="customer"]')!.value).toBe('Pellwitz Labs')
    await press(act(root, 'saveSalesOrder'))
    expect(engine.context.shown('sales', 'SO-4142')).toMatchObject({ customer: 'pellwitz', contents: '10 PT-1800', status: 'draft' })
    expect(read(root.querySelector('.ui-page-header'))).toContain('SO-4142, Pellwitz Labs')
    await press([...document.querySelectorAll<HTMLElement>('.ui-toast button')].find((each) => read(each) === 'Undo'))
    expect(read(root.querySelector('.ui-page-header'))).toContain('New order')
    expect(root.querySelector<HTMLInputElement>('[name="customer"]')!.value).toBe('Pellwitz Labs')
  })

  test('without a customer or an item it says what is missing', async () => {
    const { root, engine } = await open('/sales/new')
    await press(act(root, 'saveSalesOrder'))
    expect(read(root.querySelector('form.draft'))).toContain('Choose a customer.')
    expect(engine.store.tables.sales).toHaveLength(15)
    expect(read(root.querySelector('.first'))).toBe('Add an item to see the earliest date.')
  })
})
