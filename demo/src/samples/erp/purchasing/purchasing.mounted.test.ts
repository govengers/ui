// Buying on the screen: orders go out by supplier with the freight worked out, what costs more waits
// for a yes with everything one needs to give it, and every step can be taken back.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { button, enter, key, line, type Open, opens, press, text, texts } from '../testing'

const open = opens('/purchasing')
const status = ({ engine }: Open, id: string): string => engine.context.shown('purchases', id).status
/** Longer than a new question refuses an answer (ui/steady.ts). */
const readIt = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 700))

describe('what runs low', () => {
  test('stands by supplier with what cannot wait first, and says what each order comes to', async () => {
    const { root } = await open()
    expect(line(root)).toBe('6 items run low. 2 have to be ordered today.')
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
    expect(line(all.root)).toBe('4 items run low. 2 have to be ordered today.')
    expect(all.root.querySelector<HTMLInputElement>('[name="take-LL-12"]')!.checked).toBe(false)
    await press(button('Undo'))
    expect(line(all.root)).toStartWith('6 items run low')
  })
  test('a ticked item without a quantity is asked for, not left out', async () => {
    const all = await open()
    await enter(all.root.querySelector<HTMLInputElement>('[name="quantity-LL-12"]')!, '')
    await press(button('Order 2 items, €2,068.80'))
    expect(text(all.root, '.place [role="alert"]')).toBe('Enter how much LED light bar 1200 to order, or take the tick away.')
    expect([(document.activeElement as HTMLInputElement).name, all.engine.store.tables.purchases.some((order) => order.id === 'PO-3327')]).toEqual(['quantity-LL-12', false])
  })
  test('a sum over the limit says in words who has to agree', async () => {
    const { root } = await open()
    await enter(root.querySelector<HTMLInputElement>('[name="quantity-AC-650"]')!, '50')
    expect(text(root, '.place .limit')).toBe('An order over €5,000.00 needs the yes of operations.')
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
    expect(text(root, '.verdict')).toBe('Approved by 19 Jan, it is here in time for Assembly of MO-2218 on 29 Jan. SO-4139 for Kettwich Drives hangs on it.')
    expect(text(root, '[data-dearer]')).toBe('€188.60 last time, +4.2%')
    // Said once: the question names what comes, the Button what it costs, the sentence until when.
    expect(text(root, '.ui-decision-card__title')).toBe('Order these 2 items?')
    expect(root.querySelector('.ui-decision-card__due')).toBeNull()
    expect(text(root, '[data-pane="main"] .ui-pane-head')).toEndWith('PO-3324')
    // The worktop runs out on 21 Jan, a day before this order could be here: told is the worst day it can change.
    expect(texts(root, '.charts figure').map((each) => /(\d pcs(?: short)?)\s*Lowest without it(,| from) (\d+ \w+)/.exec(each)?.slice(1))).toEqual([['5 pcs short', ',', '29 Jan'], ['5 pcs', ' from', '22 Jan']])
  })
  test('a reason that was begun is there again after a look at the next order', async () => {
    const { root, go } = await open('/purchasing?tab=approve&item=PO-3325')
    await press(button('Send back', root))
    await enter(root.querySelector<HTMLTextAreaElement>('textarea')! as unknown as HTMLInputElement, 'Wait for the February list.')
    await go('/purchasing?tab=approve&item=PO-3324')
    expect(root.querySelector('textarea')).toBeNull()
    await go('/purchasing?tab=approve&item=PO-3325')
    expect([root.querySelector('textarea')?.value, root.querySelector<HTMLElement>('.ui-decision-card [type="submit"]')?.dataset['action']]).toEqual(['Wait for the February list.', 'returnPurchase'])
  })
  test('a price that goes up on a day has to be answered the day before', async () => {
    const { root, engine } = await open('/purchasing?tab=approve')
    engine.store.update('purchases', 'PO-3324', { status: 'ordered' })
    engine.store.update('purchases', 'PO-3326', { status: 'ordered' })
    await settle(12)
    expect(line(root)).toEndWith('The first one needs an answer by 29 Jan.')
  })
  test('what nobody waits for says so, with what is left without it', async () => {
    const { root } = await open('/purchasing?tab=approve&item=PO-3325')
    expect(text(root, '.ui-decision-card__title')).toBe('Order 600 m Steel tube 60 × 60 × 3?')
    expect(text(root, '.verdict')).toBe('No order waits for it. Without it 150.2 m are left on 9 Feb. With it there is enough for about 26 more working days. Also with it, 42.6 m are missing on 21 Jan.')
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
    expect(line(all.root)).toBe('8 orders are open, €22,188.20. One is overdue.')
    expect(text(all.root, 'tbody [data-key]')).toContain('2 working days overdue')
    expect(text(all.root, '[data-key="PO-3307"]')).toContain('14 Jan26 Jan')
    await press(all.root.querySelector<HTMLElement>('[data-key="PO-3307"] td'))
    // Not the one in the menu of a row.
    await press([...document.querySelectorAll<HTMLElement>('[data-action="askEarlierDate"]')].filter((each) => !each.closest('tr')).at(-1))
    expect(text(all.root, '[data-key="PO-3307"]')).toContain('asked at 08:10')
    expect(all.engine.context.shown('purchases', 'PO-3307').due).toStartWith('2027-01-26')
  })
  test('a service that was approved brings nothing: nobody is asked when it comes', async () => {
    const { root, engine } = await open('/purchasing?tab=open&item=PO-3326')
    engine.store.update('purchases', 'PO-3326', { status: 'ordered' })
    await settle(12)
    const drawer = document.querySelector('.look')!.closest<HTMLElement>('.ui-detail-drawer__panel, aside, dialog')!
    expect(drawer).toBeTruthy()
    expect([drawer.querySelector('[data-action="askEarlierDate"]'), button('Open the delivery', drawer) ?? null, text(document, '.look .lead')]).toEqual([null, null, 'A service, not a part: no order waits for it.'])
    expect(root.querySelectorAll('tbody tr').length).toBeGreaterThan(0)
  })
  test('is found by what it brings, and keeps its search on the way back', async () => {
    const { root, go } = await open('/purchasing?tab=open&search=lifting')
    expect(texts(root, 'tbody tr').length).toBeGreaterThan(0)
    expect(texts(root, 'tbody tr').every((row) => row.includes('AC-650'))).toBe(true)
    await go('/purchasing/PO-3307')
    expect(root.querySelector('.ui-page-header a')!.getAttribute('href')).toContain('search=lifting')
  })
  test('the page of an order says how many customers its delay costs, and shows all who need it', async () => {
    const { root } = await open('/purchasing/PO-3307')
    // SO-4127 would be late without this delay as well: it needs the next delivery.
    expect(line(root)).toBe('Comes on 26 Jan, 8 working days later than confirmed. 3 customer orders are late because of it.')
  })
  test('of many who need it the first ones stand there, and one press shows the others', async () => {
    const { root, engine } = await open('/purchasing/PO-3309')
    const { lines } = engine.store.tables.purchases.find((each) => each.id === 'PO-3309')!
    engine.store.update('purchases', 'PO-3307', { status: 'returned' })
    engine.store.update('purchases', 'PO-3309', { lines: [...lines, { item: 'AC-650', quantity: 40, price: 118.4, due: 10 }, { item: 'CB-2', quantity: 48, price: 64.9, due: 10 }] })
    engine.store.update('purchases', 'PO-3318', { status: 'returned' })
    await settle(12)
    expect(texts(root, '.hangs li').at(-1)).toMatch(/^Show \d more$/)
    await press(root.querySelector<HTMLElement>('.hangs button'))
    expect([texts(root, '.hangs li').length > 5, root.querySelector('.hangs button'), document.activeElement?.tagName]).toEqual([true, null, 'A'])
  })
  test('what comes in two parts says both days and counts each need once', async () => {
    const { root, engine } = await open('/purchasing/PO-3307')
    const [first] = engine.store.tables.purchases.find((each) => each.id === 'PO-3307')!.lines
    const { was: _, ...kept } = first!
    engine.store.update('purchases', 'PO-3307', { lines: [{ ...kept, quantity: 10, due: 7 }, { ...first!, quantity: first!.quantity - 10 }] })
    await settle(12)
    expect(line(root)).toStartWith('Comes in parts, on 21 Jan and 26 Jan.')
    expect(root.querySelectorAll('.charts figure')).toHaveLength(1)
    expect(texts(root, '.ui-table tbody tr').filter((row) => row.includes('Lifting column')).map((row) => /(\d\d Jan)/.exec(row)?.[1])).toEqual(['21 Jan', '26 Jan'])
  })
  test('the page of an order leads on to where it is settled', async () => {
    const { root } = await open('/purchasing/PO-3318')
    expect(text(root, 'h1')).toBe('PO-3318, Tillmark Castors')
    expect(button('Open the delivery').getAttribute('href')).toEndWith('/receiving/PO-3318')
    expect(line(root)).toBe('At dock 2 since 07:10, not booked in yet. One customer order is late because of it.')
    expect(line((await open('/purchasing/PO-3307')).root)).toBe('Comes on 26 Jan, 8 working days later than confirmed. 3 customer orders are late because of it.')
    expect(line((await open('/purchasing/PO-3303')).root)).toBe('Should have come on 8 Jan, 2 working days ago. No order waits for it.')
    expect((await open('/purchasing/PO-3307', { show: 'error' })).root.querySelector('.ui-page-header__facts')).toBeNull()
    expect(text((await open('/purchasing/PO-9999')).root, 'main')).toContain('There is no order PO-9999')
  })
  test('suppliers: who keeps their dates least stands first, and leads to what is open there', async () => {
    const { root, router } = await open('/purchasing?tab=suppliers')
    expect(text(root, 'tbody [data-key]')).toStartWith('Vestrup Motion Kolding, DK71%')
    expect(root.querySelector('tbody [role="img"]')!.getAttribute('aria-label')).toBe('5 of the last twelve deliveries of Vestrup Motion were late, by up to 8 days.')
    await press(root.querySelector<HTMLElement>('[data-key="vestrup"] td'))
    await press(button('Show the 2 open orders'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await settle(8)
    expect(router.currentRoute.value.query['tab']).toBe('open')
    expect([...root.querySelectorAll<HTMLElement>('tbody [data-key]')].map((row) => row.dataset['key'])).toEqual(['PO-3307', 'PO-3321'])
  })
})
