// Buying on the screen: orders go out by supplier with the freight worked out, what costs more waits
// for a yes with everything one needs to give it, and every step can be taken back.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../../testing'
import type { Tables } from '../data/model'
import type { Shown } from '../world/calls'

type Open = OpenSample<Tables, Shown>
const open = (path = '/purchasing', options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('erp', path, options)
const read = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const text = (root: ParentNode, selector: string): string => read(root.querySelector(selector))
const texts = (root: ParentNode, selector: string): string[] => [...root.querySelectorAll(selector)].map(read)
const line = (root: ParentNode): string => text(root, '.ui-page-header__subtitle')
const button = (name: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('button, a')].find((each) => read(each) === name)!
const status = ({ engine }: Open, id: string): string => engine.context.shown('purchases', id).status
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
async function key(name: string, options: KeyboardEventInit = {}): Promise<void> {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...options }))
  await settle(8)
}
/** Longer than a new question refuses an answer (ui/steady.ts). */
const readIt = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 700))

describe('what runs low', () => {
  test('stands by supplier with what cannot wait first, and says what each order comes to', async () => {
    const { root } = await open()
    expect(line(root)).toBe('6 items run low, €5,560.80. 2 have to be ordered today.')
    expect(texts(root, '.ui-tabs [role="tab"], .ui-tabs a').slice(0, 4)).toEqual(['To order 6', 'To approve 3', 'Open orders 8', 'Suppliers 8'])
    expect(texts(root, '[data-action="placePurchase"]')).toEqual(['Order 3 items, €2,582.80', 'Order 1 item, €2,416.00', 'Order 1 item, €416.00', 'Order 1 item, €224.80'])
    expect(texts(root, '.ui-table__group .ui-table__cell .freight').filter((each) => each.includes('48.00'))[0]).toBe('€48.00 freight, free with €632.00 more')
  })
  test('ten columns more and the freight falls away; more than the limit asks for a yes', async () => {
    const all = await open()
    const quantity = all.root.querySelector<HTMLInputElement>('[name="quantity-AC-650"]')!
    await enter(quantity, '30')
    expect(texts(all.root, '[data-action="placePurchase"]')[1]).toBe('Order 1 item, €3,552.00')
    await enter(quantity, '50')
    expect(texts(all.root, '[data-action="placePurchase"]')[1]).toBe('Ask for 1 item, €5,920.00')
    await press(all.root.querySelectorAll<HTMLElement>('[data-action="placePurchase"]')[1])
    expect(status(all, 'PO-3327')).toBe('approval')
    expect(text(document, '.ui-toast')).toContain('PO-3327 waits for its approval, €5,920.00.')
  })
  test('what is not ticked stays, and the order goes out without it', async () => {
    const all = await open()
    await press(all.root.querySelector<HTMLElement>('[name="take-LL-12"]'))
    await press(button('Order 2 items, €2,068.80'))
    expect(status(all, 'PO-3327')).toBe('ordered')
    expect(line(all.root)).toBe('4 items run low, €3,492.00. 2 have to be ordered today.')
    expect(all.root.querySelector<HTMLInputElement>('[name="take-LL-12"]')!.checked).toBe(false)
    await press(button('Undo'))
    expect(line(all.root)).toStartWith('6 items run low')
  })
  test('a quantity somebody typed is still there after a look at another tab', async () => {
    const { root, go } = await open()
    await enter(root.querySelector<HTMLInputElement>('[name="quantity-AC-650"]')!, '30')
    await go('/purchasing?tab=suppliers')
    await go('/purchasing')
    expect(root.querySelector<HTMLInputElement>('[name="quantity-AC-650"]')!.value).toBe('30')
  })
  test('refused, it keeps the ticks and says why at the button', async () => {
    const { root } = await open('/purchasing', { show: 'refuse' })
    await press(root.querySelector<HTMLElement>('[data-action="placePurchase"]'))
    expect(text(root, '.ui-table__group [role="alert"]')).not.toBe('')
    expect(root.querySelectorAll<HTMLInputElement>('[name^="take-"]:checked')).toHaveLength(6)
  })
})

describe('what needs a yes', () => {
  test('the first one says who needs it, until when, and that a price went up', async () => {
    const { root } = await open('/purchasing?tab=approve')
    expect(line(root)).toBe('3 orders over the limit wait for you, €17,576.00. The first one needs an answer by 19 Jan.')
    expect(texts(root, '.ui-item-list [data-row]').map((row) => row.split('€')[0])).toEqual(['Moorwald Holzwerk', 'Ebersroth Coatings', 'Radevik Stahl'])
    expect(text(root, '.ui-decision-about__text')).toBe('Approved by 19 Jan it is here in time for Assembly of MO-2218 on 29 Jan. After that MO-2218 waits. SO-4139 for Kettwich Drives hangs on it.')
    expect(text(root, '[data-dearer]')).toBe('€188.60 last time, +4.2 %')
  })
  test('what nobody waits for says so, with what is left without it', async () => {
    const { root } = await open('/purchasing?tab=approve&item=PO-3325')
    expect(text(root, '.ui-decision-about__text')).toBe('No order waits for it. Without it 150.2 m are left on 9 Feb. With it there is enough for 26 more working days.')
  })
  test('by key: A approves and the next one opens, R asks why, Undo brings the last one back', async () => {
    const all = await open('/purchasing?tab=approve')
    const { root } = all
    root.querySelector<HTMLElement>('[data-row="PO-3324"] .ui-item__press')!.focus()
    await key('a')
    expect(status(all, 'PO-3324')).toBe('ordered')
    expect(text(root, '[data-pane="main"] .ui-pane-head')).toStartWith('Ebersroth CoatingsPO-3326')
    await readIt()
    await key('r')
    expect(status(all, 'PO-3326')).toBe('approval')
    const why = root.querySelector<HTMLTextAreaElement>('textarea')!
    expect(document.activeElement).toBe(why)
    why.value = 'Get a second offer.'
    why.dispatchEvent(new Event('input', { bubbles: true }))
    await readIt()
    root.querySelector<HTMLFormElement>('.ui-decision-card form')!.requestSubmit()
    await settle(10)
    expect(all.engine.context.shown('purchases', 'PO-3326')).toMatchObject({ status: 'returned', returned: 'Get a second offer.' })
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(status(all, 'PO-3326')).toBe('approval')
  })
  test('with the last one gone it says that nothing waits, and what was decided', async () => {
    const all = await open('/purchasing?tab=approve')
    for (let left = 3; left > 0; left -= 1) {
      await press(all.root.querySelector<HTMLElement>('[data-answer="approve"]'))
      await readIt()
    }
    expect(text(all.root, '.nothing')).toStartWith('Nothing waits for you')
    expect(texts(all.root, '.nothing li a')).toEqual(['PO-3325', 'PO-3326', 'PO-3324'])
  })
  test('one that was decided elsewhere says so', async () => {
    expect(text((await open('/purchasing?tab=approve&item=PO-3318')).root, 'main')).toContain('PO-3318 has been decided')
  })
})

describe('what is on its way', () => {
  test('the overdue one on top, a moved one with the day it was, and the question for an earlier date', async () => {
    const all = await open('/purchasing?tab=open')
    expect(line(all.root)).toBe('8 orders are on their way, €22,188.20. One is overdue.')
    expect(text(all.root, 'tbody [data-key]')).toContain('2 days overdue')
    expect(text(all.root, '[data-key="PO-3307"]')).toContain('14 Jan26 Jan')
    await press(all.root.querySelector<HTMLElement>('[data-key="PO-3307"] td'))
    // Not the one in the menu of a row.
    await press([...document.querySelectorAll<HTMLElement>('[data-action="askEarlierDate"]')].filter((each) => !each.closest('tr')).at(-1))
    expect(text(all.root, '[data-key="PO-3307"]')).toContain('asked at 08:10')
    expect(all.engine.context.shown('purchases', 'PO-3307').due).toStartWith('2027-01-26')
  })
  test('the page of an order leads on to where it is settled', async () => {
    const { root } = await open('/purchasing/PO-3318')
    expect(text(root, 'h1')).toBe('PO-3318, Tillmark Castors')
    expect(button('Open the delivery').getAttribute('href')).toEndWith('/receiving/PO-3318')
    expect(text((await open('/purchasing/PO-9999')).root, 'main')).toContain('There is no order PO-9999')
  })
  test('suppliers: who keeps their dates least stands first, and leads to what is open there', async () => {
    const { root, router } = await open('/purchasing?tab=suppliers')
    expect(text(root, 'tbody [data-key]')).toStartWith('Vestrup Motion Kolding, DK71 %')
    expect(root.querySelector('tbody [role="img"]')!.getAttribute('aria-label')).toBe('5 of the last twelve deliveries of Vestrup Motion were late, by up to 8 days.')
    await press(root.querySelector<HTMLElement>('[data-key="vestrup"] td'))
    await press(button('Show the 2 open orders'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await settle(8)
    expect(router.currentRoute.value.query['tab']).toBe('open')
    expect([...root.querySelectorAll<HTMLElement>('tbody [data-key]')].map((row) => row.dataset['key'])).toEqual(['PO-3307', 'PO-3321'])
  })
})
