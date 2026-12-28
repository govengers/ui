// A morning at the dock: a truck is counted with one tap, a scanner finds the way, what is missing or
// damaged is said, and a lost connection stops nobody.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../../testing'
import type { Tables } from '../data/model'
import type { Shown } from '../world/calls'

type Open = OpenSample<Tables, Shown>
const open = (path = '/receiving', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('erp', path, options)
const read = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const text = (root: ParentNode, selector: string): string => read(root.querySelector(selector))
const texts = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map(read)
const field = (root: ParentNode, name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
const go = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('.ui-pane-foot .go')!
const button = (name: string): HTMLElement => [...document.querySelectorAll('button')].find((each) => read(each) === name)!
async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(8)
}
async function enter(input: HTMLInputElement, value: string): Promise<void> {
  input.focus()
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(4)
}
/** What a scanner does: it types and presses Enter. */
async function scan(root: ParentNode, value: string, nth = 1): Promise<void> {
  const input = root.querySelectorAll<HTMLInputElement>('[name="scan"]')[nth]!
  await enter(input, value)
  input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(8)
}

describe('the dock', () => {
  test('begins with the truck that has stood longest and somebody waits for', async () => {
    const { root } = await open()
    expect(text(root, '.ui-page-header__subtitle')).toBe('2 trucks are at the gate. One more comes today. One should have been here already.')
    expect(texts(root, '.ui-item-list h2')).toEqual(['At the gate2', 'Still to come today1', 'Overdue1', 'Later4'])
    expect(text(root, '[aria-current="true"]')).toContain('Tillmark Castors')
    expect(text(root, '.hurry')).toBe('MO-2211 waits for it. SO-4124 for Hartlage Tools ships a day late without it.')
    expect(field(root, 'count-CS-125').value).toBe('60')
  })

  test('one tap books it in, says what it was for and goes on to the next truck; Undo puts it back', async () => {
    const { root, engine, router } = await open('/receiving/PO-3318')
    const before = structuredClone(engine.store.tables)
    expect(read(go(root))).toStartWith('Book in 60 pcs')
    await press(go(root))
    expect(text(root, '.goes')).toStartWith('Assembly of MO-2211 can start on 19 Jan. SO-4124 for Hartlage Tools ships on 21 Jan, as promised.')
    expect(texts(root, '.booked li')).toEqual(['60 pcs Castor 125 mm, with brake CS-125A-05-1'])
    expect(document.activeElement?.className).toBe('done')
    await press(button('Undo'))
    expect(engine.store.tables).toEqual(before)
    await press(go(root))
    await press(go(root))
    expect(router.currentRoute.value.path).toBe('/receiving/PO-3312')
  })

  test('a truck that comes early is put to a free dock and counted', async () => {
    const { root, engine } = await open('/receiving/PO-3309')
    expect([...root.querySelectorAll<HTMLInputElement>('[name="dock"]')].map((radio) => radio.disabled)).toEqual([true, true, false, false])
    await press(root.querySelector<HTMLElement>('[data-action="registerArrival"]'))
    expect(engine.context.shown('purchases', 'PO-3309')).toMatchObject({ status: 'arrived', dock: 3 })
    // Too many for one place: they are spread over two.
    expect(texts(root, '.places label')).toEqual(['11 pcs into', '9 pcs into'])
  })
})

describe('the count', () => {
  test('goes line by line, and what is missing comes later or never', async () => {
    const { root, engine } = await open('/receiving/PO-3312')
    expect(read(go(root))).toStartWith('Next: Fixing kit M8')
    await press(go(root))
    await enter(field(root, 'count-FK-8'), '80')
    expect(text(root, '.rest legend, .rest .ui-field__label')).toBe('20 pcs are missing')
    expect(read(go(root))).toStartWith('Book in 280 pcs')
    await press(go(root))
    expect(engine.store.tables.purchases.find((each) => each.id === 'PO-3312')).toMatchObject({ status: 'ordered', lines: [{ received: 200 }, { received: 80 }] })
    expect(text(root, '.rest')).toStartWith('20 pcs Fixing kit M8 still to come')
  })

  test('more than ordered is kept only on purpose', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    await enter(field(root, 'count-CS-125'), '72')
    await press(go(root))
    expect(text(document, 'dialog[open]')).toContain('That is 12 pcs of Castor 125 mm, with brake more than PO-3318 asks for.')
    await press(button('Count again'))
    expect(engine.context.shown('purchases', 'PO-3318').status).toBe('arrived')
    await press(go(root))
    await press(button('Keep all 72 pcs'))
    expect(engine.context.shown('purchases', 'PO-3318').status).toBe('received')
  })

  test('damaged ones go apart', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    await press(field(root, 'damaged-CS-125'))
    await enter(field(root, 'bad-CS-125'), '4')
    await press(go(root))
    expect(engine.store.tables.bins.filter((bin) => bin.lot === 'PO-3318' && bin.state === 'inspection').map((bin) => bin.quantity)).toEqual([4])
    expect(texts(root, '.booked .bin')[1]).toStartWith('Damaged, apart in')
  })

  test('a count that was begun is still there after a look at another truck', async () => {
    const { root, go: visit } = await open('/receiving/PO-3312')
    await enter(field(root, 'count-LF-M10'), '190')
    await visit('/')
    await visit('/receiving/PO-3312')
    expect(field(root, 'count-LF-M10').value).toBe('190')
  })
})

describe('a scanner', () => {
  test('finds a delivery, an item, a place and a quantity, and says what it does not know', async () => {
    const { root, router } = await open()
    await scan(root, 'fk-8', 0)
    expect(router.currentRoute.value.path).toBe('/receiving/PO-3312')
    expect(root.querySelector('[data-line="FK-8"][data-open]')).not.toBeNull()
    await scan(root, '95')
    expect(field(root, 'count-FK-8').value).toBe('95')
    await scan(root, 'A-03-2')
    expect(text(root, '.scan [role="alert"], .scan .ui-field__error')).toContain('A-03-2 holds Lifting column, 650 mm.')
    await scan(root, 'PO-3318')
    expect(router.currentRoute.value.path).toBe('/receiving/PO-3318')
    await scan(root, 'XX-1')
    expect(text(root, '.scan [role="alert"], .scan .ui-field__error')).toContain('"XX-1" is not in this delivery.')
  })
  test('is heard wherever the focus is', async () => {
    const { root } = await open('/receiving/PO-3318')
    go(root).focus()
    go(root).dispatchEvent(new KeyboardEvent('keydown', { key: 'C', bubbles: true, cancelable: true, shiftKey: true }))
    expect(document.activeElement?.getAttribute('name')).toBe('scan')
  })
})

describe('what is not as it should be', () => {
  test('without a connection the count waits and is sent when there is one', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    engine.show('offline')
    await settle(8)
    await press(go(root))
    expect(text(root, '.ui-banner')).toStartWith('Not sent yet')
    expect(text(root, '[data-row="PO-3318"]')).toContain('Not sent yet')
    expect(engine.context.shown('purchases', 'PO-3318').status).toBe('arrived')
    engine.show('normal')
    for (let round = 0; round < 40 && engine.context.shown('purchases', 'PO-3318').status === 'arrived'; round += 1) await new Promise((resolve) => setTimeout(resolve, 100))
    await settle(8)
    expect(engine.context.shown('purchases', 'PO-3318').status).toBe('received')
    expect(text(root, '.done')).toStartWith('Booked in at')
  })
  test('a refused booking stays as it was counted, with the reason at the button', async () => {
    const { root } = await open('/receiving/PO-3318', { show: 'refuse' })
    await enter(field(root, 'count-CS-125'), '59')
    await press(go(root))
    expect(text(root, '.ui-pane-foot [role="alert"]')).not.toBe('')
    expect(field(root, 'count-CS-125').value).toBe('59')
  })
  test('nothing on its way, nothing read, no such delivery', async () => {
    expect(text((await open('/receiving', { show: 'empty' })).root, 'main')).toContain('No delivery is on its way')
    expect(text((await open('/receiving', { show: 'error' })).root, 'main')).toContain('The deliveries could not be read')
    const { root } = await open('/receiving/PO-9999')
    expect(text(root, 'main')).toContain('PO-9999 is not on its way')
  })
})
