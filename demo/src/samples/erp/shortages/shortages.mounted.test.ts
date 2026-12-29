// The morning of the operations manager on the screen: what the page says is what the plan works out,
// each step does what its button promises, and Undo brings every figure back.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { button, key, line, open, press, read, text, texts } from '../testing'

const count = (root: ParentNode): string => text(root, '.ui-app-shell__nav .ui-nav-entry__count')
const main = (root: ParentNode): HTMLButtonElement => root.querySelector<HTMLButtonElement>('.ui-pane-foot [data-next]')!

describe('the morning', () => {
  test('begins with the part that holds up most customers', async () => {
    const { root } = await open()
    expect(document.title).toBe('Shortages - Stillage')
    expect(line(root)).toBe('5 customer orders will ship late, €46,351.70. Planned today at 05:30.')
    expect(count(root)).toBe('4')
    expect(texts(root, '.ui-item-list h2')).toEqual(['Customers wait2', 'Production waits2', 'Order soon3'])
    expect(text(root, '.ui-item-list [aria-current]')).toBe('Lifting column, 650 mmUp to 50 pcs short from 15 Jan4 orders late')
    expect(text(root, '.why')).toBe('Up to 50 pcs short from 15 Jan. Vestrup Motion moved PO-3307 (40 pcs) from 14 Jan to 26 Jan.')
    expect(text(root, '.sum')).toBe('No fix picked. 4 orders stay late, €40,372.70.')
  })

  test('a tick says what it would do and changes nothing', async () => {
    const { root, engine } = await open()
    const before = JSON.stringify(engine.store.tables)
    await press(root.querySelector<HTMLInputElement>('[name="fix-transfer"]'))
    expect(text(root, '.sum')).toBe('2 orders would stay late, €20,872.30. No extra cost.')
    expect(texts(root, '.moved')).toEqual(['19 Jan', '28 Jan'])
    // The chart shows what it would make of the worst day, over what it is without.
    expect(text(root, '.ui-chart')).toContain('Before')
    await press(button('Clear'))
    expect(text(root, '.sum')).toStartWith('No fix picked.')
    expect(JSON.stringify(engine.store.tables)).toBe(before)
  })

  test('ends with no late order after two steps, and Undo takes both back', async () => {
    const { root, router, go } = await open()
    await press(main(root))
    expect(text(root, '.sum')).toBe('All 4 orders would ship as promised. €186.00 on top. Still to settle: 2 days with more work than hours')
    await press(main(root))
    expect(line(root)).toStartWith('1 customer order will ship late, €5,979.00.')
    expect(count(root)).toBe('3')
    // The part stays open though it has left the list, and leads on to the next one.
    expect(root.querySelector('[data-row="AC-650"]') === null).toBe(true)
    expect(text(root, '.covered')).toBe('All 4 orders it held up ship as promised.Next part: Castor 125 mm, with brake')
    // So do the customers one can tell now, each with the day it is; what was won stays as an outline.
    expect(texts(root, '.held .ships')).toEqual(['19 Janas promised', '21 Janas promised', '26 Janas promised', '28 Janas promised'])
    expect(root.querySelectorAll('.held .was')).toHaveLength(4)
    // What the fix cost the others is still to be settled, and is said until it is.
    expect(text(root, '.strain')).toBe('Assembly on 26 Jan has 26.8 h of work for 24 h. Test and pack on 27 Jan has 9 h of work for 8 h. Open the plan')
    await press(root.querySelector<HTMLElement>('.covered a'))
    expect(text(root, '.why')).toContain('60 pcs of PO-3318 have stood at dock 2 since 07:10, not booked in.')
    // Whoever is at the dock counts them: the way there is the button here.
    expect(read(main(root))).toBe('Open the delivery')
    await press(main(root))
    expect(router.currentRoute.value.path).toBe('/receiving/PO-3318')
    await press(root.querySelector<HTMLElement>('[data-action="bookReceipt"]'))
    expect(texts(root, '.goes p')).toEqual(['Assembly of MO-2211 can start on 19 Jan.', 'SO-4124 for Hartlage Tools ships on 21 Jan, as promised.'])
    await go('/')
    expect(line(root)).toStartWith('Every customer order ships as promised.')
    expect(texts(root, '.ui-item-list h2')).toEqual(['Production waits2', 'Order soon3'])

    await key('z', { code: 'KeyZ', ctrlKey: true })
    await key('z', { code: 'KeyZ', ctrlKey: true })
    expect(line(root)).toStartWith('5 customer orders will ship late, €46,351.70.')
    expect(count(root)).toBe('4')
  })

  test('who waits stands on the days of the chart, before the fixes, and a sentence says how much is missing on the first day', async () => {
    const { root } = await open()
    expect([...root.querySelectorAll('.detail > *')].map((each) => each.className.split(' ')[0] || each.tagName)).toEqual(['HEADER', 'days', 'fixes'])
    // From the promised day to the day it ships, under the bars of the same days: 19 Jan is the sixth of 21, 28 Jan the thirteenth.
    const track = root.querySelector<HTMLElement>('.ui-chart__under .held li')!.style
    expect([parseFloat(track.getPropertyValue('--_from')).toFixed(1), parseFloat(track.getPropertyValue('--_to')).toFixed(1)]).toEqual(['26.2', '59.5'])
    // 10 are missing on the 15th and 50 on the 25th; of the control boxes it is 10 from the first day on.
    expect(texts(root, '.ui-item-list [data-row="CB-2"]')[0]).toContain('10 pcs short from 29 Jan')
    // Where the heads of the columns have no room, each figure says what it is.
    expect(texts(root, '.fix .named').slice(0, 2)).toEqual(['From', '2 orders on time'])
  })

  test('nobody applies what he has not read: the second click of a double click does nothing', async () => {
    const { root, engine } = await open()
    const before = engine.store.tables.purchases.length
    main(root).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await settle(1)
    main(root).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
    await settle(12)
    expect(text(root, '.sum')).toStartWith('All 4 orders would ship as promised.')
    expect(engine.store.tables.history.some(({ kind }) => kind.startsWith('fix.'))).toBe(false)
    expect(engine.store.tables.purchases).toHaveLength(before)
  })

  test('nor before what it would do has been worked out, however long that takes', async () => {
    const { root, engine } = await open()
    engine.show('slow')
    await press(root.querySelector<HTMLInputElement>('[name="fix-transfer"]'))
    await new Promise((resolve) => setTimeout(resolve, 1100))
    main(root).click()
    await new Promise((resolve) => setTimeout(resolve, 2600))
    expect(engine.store.tables.history.some(({ kind }) => kind.startsWith('fix.'))).toBe(false)
    expect(text(root, '.sum')).toStartWith('2 orders would stay late')
  }, 10_000)

  test('what is ticked for another part stays when the one before it is carried out', async () => {
    const { root, engine, go } = await open('/?part=TU-6060')
    const tick = (): HTMLInputElement | null => root.querySelector<HTMLInputElement>('[name="fix-release"]')
    await press(tick())
    await go('/?part=AC-650')
    await press(main(root))
    engine.show('slow')
    main(root).click()
    await go('/?part=TU-6060')
    await new Promise((resolve) => setTimeout(resolve, 6000))
    expect(engine.store.tables.history.some(({ kind }) => kind === 'fix.transfer')).toBe(true)
    expect(tick()?.checked).toBe(true)
  }, 10_000)

  test('with one way out the button is that way', async () => {
    const { root, engine } = await open('/?part=CB-2')
    expect(read(main(root))).toBe('Order 24 pcs from Quindel Elektronik')
    await press(main(root))
    expect(engine.store.tables.purchases.at(-1)).toMatchObject({ supplier: 'quindel', status: 'ordered' })
    expect(root.querySelector('[data-row="CB-2"]') === null).toBe(true)
  })

  test('new dates can be promised for what stays late', async () => {
    const { root, engine } = await open()
    await press(button('Promise new dates'))
    const dates = [...document.querySelectorAll<HTMLInputElement>('#promise-dates input')]
    expect(dates.map((input) => [input.name, input.value])).toEqual([['SO-4121', '28/01/2027'], ['SO-4125', '28/01/2027'], ['SO-4130', '28/01/2027'], ['SO-4127', '01/02/2027']])
    document.querySelector('#promise-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(10)
    expect(line(root)).toStartWith('1 customer order will ship late')
    // The part is still missing in the hall, only no customer waits for it any more.
    expect(text(root, '.ui-item-list [aria-current]')).toBe('Lifting column, 650 mmUp to 50 pcs short from 15 Jan4 orders wait')
    expect(engine.context.shown('sales', 'SO-4121').daysLate).toBe(0)
  })

  test('a lot inside its limits is released, an order that waits is approved', async () => {
    const { root, go, router } = await open('/?part=TU-6060')
    await press(root.querySelector<HTMLInputElement>('[name="fix-release"]'))
    expect(text(root, '.sum')).toBe('The gap would be closed. No extra cost.')
    await press(main(root))
    expect(text(root, '.covered p')).toBe('Production can go on as planned.')
    await go('/?part=TP-1500')
    // Whoever approves wants the prices and what hangs on it: the way there is the button here.
    expect(read(main(root))).toBe('Open the approval')
    await press(main(root))
    expect(router.currentRoute.value.fullPath).toBe('/purchasing?tab=approve&item=PO-3324')
    await press(root.querySelector<HTMLElement>('[data-answer="approve"]'))
    await go('/')
    expect(root.querySelector('[data-row="TP-1500"]') === null).toBe(true)
  })
})

describe('by keyboard', () => {
  test('arrows open the next part, Right goes into it, Ctrl and Enter applies, Escape comes back', async () => {
    const { root, router } = await open()
    root.querySelector<HTMLElement>('[data-row="AC-650"] .ui-item__press')!.focus()
    await key('ArrowDown')
    expect(router.currentRoute.value.query['part']).toBe('CS-125')
    expect(document.activeElement?.closest<HTMLElement>('[data-row]')?.dataset['row']).toBe('CS-125')
    expect(text(root, '[data-pane="main"] h2')).toBe('Castor 125 mm, with brake')
    await key('ArrowUp')
    await key('ArrowRight')
    expect(read(document.activeElement)).toBe('Lifting column, 650 mm')
    await press(root.querySelector<HTMLInputElement>('[name="fix-transfer"]'))
    root.querySelector<HTMLElement>('.detail')!.focus()
    await key('Enter', { ctrlKey: true })
    expect(line(root)).toStartWith('3 customer orders will ship late')
    await key('Escape')
    expect(document.activeElement?.closest<HTMLElement>('[data-row]')?.dataset['row']).toBe('AC-650')
  })
})

describe('what is not there', () => {
  test('nothing missing, nothing worked out, no such part', async () => {
    expect(text((await open('/', { show: 'empty' })).root, 'main')).toContain('Nothing is missing')
    const failed = (await open('/', { show: 'error' })).root
    expect(text(failed, 'main')).toContain('The plan could not be worked out')
    expect(failed.querySelector('.ui-panes')).toBeNull()
    expect(text((await open('/?part=XX-1')).root, 'main')).toContain('There is no part XX-1')
  })

  test('without a connection the sum is not that of other ticks', async () => {
    const { root, engine } = await open()
    engine.show('offline')
    await press(root.querySelector<HTMLInputElement>('[name="fix-transfer"]'))
    expect(text(root, '.sum')).toStartWith('No fix picked.')
    await new Promise((resolve) => setTimeout(resolve, 1050))
    expect(text(root, '.sum')).toBe('Not worked out yet: the plan does not answer.')
  })

  test('a refused step leaves everything as it is and says so', async () => {
    const { root } = await open('/', { show: 'refuse' })
    await press(main(root))
    await press(main(root))
    expect(line(root)).toStartWith('5 customer orders')
    expect(text(document, '.ui-toast')).not.toBe('')
    expect(root.querySelectorAll('.fixes input:checked')).toHaveLength(3)
  })
})
