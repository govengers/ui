// The stock on the screen: the racks show what the rows say, and what is moved, counted or released is
// moved, counted and released for everybody who plans with it.
import { describe, expect, test } from 'bun:test'
import { key, settle } from '../../../../../scripts/test/mount'
import { findIn, type Held } from './racks'
import { button, line, open, press, read } from '../testing'

const cell = (root: ParentNode, place: string): HTMLElement => root.querySelector<HTMLElement>(`[data-key="${place}"]`)!
const panel = (): HTMLElement => document.querySelector<HTMLElement>('.ui-detail-drawer__panel')!
async function send(form: string): Promise<void> {
  document.querySelector(form)!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(12)
}
function fill(name: string, value: string): void {
  const field = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('items', () => {
  test('one row each with what is free of it, and the head adds them up', async () => {
    const { root } = await open('/stock')
    expect(read(root.querySelector('.ui-page-header__subtitle'))).toBe('19 items, 17 of them in stock in 21 places, worth €25,545.60. One lot waits for its release: C-03-1')
    expect(root.querySelector<HTMLAnchorElement>('.ui-page-header__subtitle a')!.href).toContain('/stock?view=places&item=C-03-1')
    expect(root.querySelectorAll('tbody tr')).toHaveLength(19)
    const column = [...root.querySelectorAll('tbody tr')].find((row) => read(row).includes('AC-650'))!
    expect(read(column)).toContain('28 pcs920 pcs free80')
    expect(read(column)).toContain('14 Jan')
    // More than enough for the orders, less than there should be.
    expect(read([...root.querySelectorAll('tbody tr')].find((row) => read(row).includes('HS-4')))).toMatch(/Low from \d+ Jan|Low now/)
    // What is only made to order never lies here: four weeks of "enough" would say the opposite.
    const bench = [...root.querySelectorAll('tbody tr')].find((row) => read(row).includes('Made to order'))!
    expect([bench.querySelector('.ui-cell-strip'), column.querySelector('.ui-cell-strip') !== null]).toEqual([null, true])
    expect(read(bench)).not.toContain('enough')
  })
  test('with empty racks nobody has to read four zeros', async () => {
    expect(line((await open('/stock', { show: 'empty' })).root)).toBe('None of the 19 items is in stock.')
    const { root } = await open('/purchasing', { show: 'empty' })
    expect(read(root.querySelector('tbody'))).toContain('Low now')
  })
  test('an open one says how long it lasts, where it lies, and what comes and goes', async () => {
    const { router } = await open('/stock?item=AC-650')
    expect(read(panel())).toContain('Enough until 14 Jan.')
    expect([...panel().querySelectorAll('ul a')].map(read)).toEqual(['A-03-2', 'A-03-3', 'E-01-1'])
    expect(read([...panel().querySelectorAll('table')].at(-1)!)).toContain('PO-3307')
    await press(panel().querySelector<HTMLElement>('ul a'))
    expect(router.currentRoute.value.query).toMatchObject({ view: 'places', item: 'A-03-2' })
  })
})

describe('places', () => {
  test('every place of both buildings, and the rack says what lies in it', async () => {
    const { root, engine } = await open('/stock?view=places')
    expect(root.querySelectorAll('[role="gridcell"]')).toHaveLength(40)
    expect([...root.querySelectorAll('.ui-cell-grid__part')].map(read)).toEqual(['Hall 2', 'Dockside, a day away by truck'])
    for (const bin of engine.store.tables.bins) expect(read(cell(root, bin.id))).toBe(`${bin.quantity}${bin.item}`)
    expect(cell(root, 'A-03-2').getAttribute('aria-label')).toBe('A-03-2, Lifting column, 650 mm, 12 of 20 pcs, 60% full, Can be taken')
  })
  test('a search lights what it finds', () => {
    const held = (id: string, item: string, name: string): Held => ({ id, aisle: 'A', bay: 1, level: 1, warehouse: 'hall2', bin: { item, name, lot: 'V6' } } as Held)
    const all = [held('A-01-1', 'AC-650', 'Lifting column, 650 mm'), held('A-02-1', 'CB-2', 'Control box')]
    expect([findIn(all, ' '), findIn(all, 'column 650'), findIn(all, 'a-02'), findIn(all, 'v6'), findIn(all, 'castor')]).toEqual([null, ['A-01-1'], ['A-02-1'], ['A-01-1', 'A-02-1'], []])
  })
  test('by keys: lifted, along the places that have room, put down, and taken back', async () => {
    const { root, engine } = await open('/stock?view=places')
    const at = (place: string): number | undefined => engine.store.tables.bins.find((bin) => bin.id === place)?.quantity
    cell(root, 'A-04-3').focus()
    key(cell(root, 'A-04-3'), ' ')
    await settle(2)
    // A-05-3 is free; A-03-3 beside it holds something else and is stepped over.
    key(cell(root, 'A-04-3'), 'ArrowRight')
    await settle(2)
    expect('target' in cell(root, 'A-05-3').dataset).toBe(true)
    key(cell(root, 'A-04-3'), ' ')
    await settle(12)
    expect([at('A-04-3'), at('A-05-3')]).toEqual([undefined, 52])
    await press(button('Undo', document))
    expect([at('A-04-3'), at('A-05-3')]).toEqual([52, undefined])
  })
  test('by keys: to the end of a row that is full it goes on inwards, and does not hang', async () => {
    const { root } = await open('/stock?view=places')
    const from = cell(root, 'A-04-3')
    from.focus()
    key(from, ' ')
    await settle(2)
    for (const name of ['Home', 'End', 'PageUp', 'PageDown']) {
      key(from, name)
      await settle(2)
      expect(root.querySelectorAll('[data-key][data-target]').length).toBeLessThanOrEqual(1)
    }
    key(from, 'Escape')
  })
  test('a count that the books have overtaken is not written; sent once more it is', async () => {
    const { engine } = await open('/stock?view=places&item=A-04-2')
    const held = (): number => engine.store.tables.bins.find((bin) => bin.id === 'A-04-2')!.quantity
    await press(button('Correct the count', panel()))
    fill('quantity', '4')
    engine.context.update('bins', 'A-04-2', { quantity: held() - 1 })
    await settle(4)
    const now = held()
    await send('#count-stock')
    expect(held()).toBe(now)
    expect(read(document.querySelector('#count-stock [role="alert"]'))).toContain(`The books say ${now} pcs for A-04-2 by now.`)
    expect(document.querySelector<HTMLInputElement>('[name="quantity"]')!.value).toBe('4')
    await send('#count-stock')
    expect(held()).toBe(4)
  })
  test('what is counted is one thing: another one that lies there by now does not get its number', async () => {
    const { engine } = await open('/stock?view=places&item=A-04-2')
    await press(button('Correct the count', panel()))
    fill('quantity', '4')
    engine.context.update('bins', 'A-04-2', { item: 'DR-4' })
    await settle(4)
    for (const _ of [1, 2]) await send('#count-stock')
    expect(engine.store.tables.bins.find((bin) => bin.id === 'A-04-2')).toMatchObject({ item: 'DR-4' })
    expect(engine.store.tables.history.some(({ kind }) => kind === 'corrected')).toBe(false)
    expect(read(document.querySelector('#count-stock [role="alert"]'))).not.toBe('')
  })
  test('a dialog that is opened again says nothing of the last time', async () => {
    const { engine } = await open('/stock?view=places&item=A-04-2')
    await press(button('Correct the count', panel()))
    fill('quantity', '4')
    engine.context.update('bins', 'A-04-2', { quantity: 9 })
    await settle(4)
    await send('#count-stock')
    expect(document.querySelector('#count-stock [role="alert"]')).toBeTruthy()
    await press(button('Cancel'))
    await press(button('Correct the count', panel()))
    expect(document.querySelector('#count-stock [role="alert"]')).toBeNull()
    expect(document.querySelector<HTMLInputElement>('[name="quantity"]')!.value).toBe('9')
  })
  test('what others take meanwhile changes no number that somebody is about to send', async () => {
    const { engine } = await open('/stock?view=places&item=A-03-2')
    await press(button('Move', panel()))
    expect(document.querySelector<HTMLInputElement>('[name="quantity"]')!.value).toBe('12')
    engine.context.update('bins', 'A-03-2', { quantity: 10 })
    await settle(12)
    expect(document.querySelector<HTMLInputElement>('[name="quantity"]')!.value).toBe('12')
    expect(read(document.querySelector('#move-stock'))).toContain('10 pcs')
  })
  test('how much goes stays as somebody wrote it when the place changes, as long as it fits', async () => {
    await open('/stock?view=places&item=A-03-2')
    await press(button('Move', panel()))
    fill('quantity', '3')
    const to = document.querySelector<HTMLInputElement>('#move-stock [role="combobox"]')!
    to.focus()
    key(to, 'ArrowDown')
    await settle(4)
    key(to, 'Enter')
    await settle(4)
    expect(to.value).not.toBe('')
    expect(document.querySelector<HTMLInputElement>('[name="quantity"]')!.value).toBe('3')
  })
  test('two lots laid together are found by either, and the place says both', async () => {
    const { root, engine } = await open('/stock?view=places')
    engine.context.update('bins', 'A-03-2', { quantity: 5 })
    const [first, second] = ['A-03-2', 'A-03-3'].map((id) => engine.store.tables.bins.find((bin) => bin.id === id)!)
    expect(first!.lot).not.toBe(second!.lot)
    const lots = [first!.lot, second!.lot]
    engine.context.update('bins', 'A-03-3', { quantity: 2 })
    await settle(4)
    cell(root, 'A-03-3').focus()
    key(cell(root, 'A-03-3'), ' ')
    await settle(2)
    key(cell(root, 'A-03-3'), 'ArrowDown')
    await settle(2)
    key(cell(root, 'A-03-3'), ' ')
    await settle(12)
    expect(engine.store.tables.bins.find((bin) => bin.id === 'A-03-2')).toMatchObject({ quantity: 7, lot: lots.join(', ') })
  })
  test('what is counted differently is planned anew at once', async () => {
    const { engine } = await open('/stock?view=places&item=A-04-2')
    await press(button('Correct the count', panel()))
    fill('quantity', '4')
    await settle(2)
    await send('#count-stock')
    expect(engine.store.tables.bins.find((bin) => bin.id === 'A-04-2')!.quantity).toBe(4)
    expect(read(document.querySelector('.ui-toast'))).toContain('A-04-2 corrected.')
    expect(read(document.querySelector('.ui-toast'))).toContain('late now')
  })
  test('who gets it is told in the order of the days', async () => {
    const { engine } = await open('/stock?view=places&item=A-03-2')
    for (const { id, claims } of engine.context.rows('bins')) expect([id, claims.map(({ day }) => day)]).toEqual([id, claims.map(({ day }) => day).sort()])
  })
  test('a lot within its limits is released, and a free place is asked what goes in', async () => {
    const { engine } = await open('/stock?view=places&item=C-03-1')
    expect(read(panel())).toContain('The lot is within its limits.')
    await press(panel().querySelector<HTMLElement>('[data-action="releaseInspection"]'))
    expect(engine.store.tables.bins.find((bin) => bin.id === 'C-03-1')!.state).toBe('free')
    expect(panel().querySelector('[data-action="releaseInspection"]')).toBeNull()
  })
  test('what lies in a place the books call empty is booked in there', async () => {
    const { engine } = await open('/stock?view=places&item=A-05-3')
    await press(button('Something lies here', panel()))
    const what = document.querySelector<HTMLInputElement>('#count-stock [role="combobox"]')!
    what.focus()
    what.value = 'CS-125'
    what.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    key(what, 'Enter')
    await settle(4)
    expect(what.value).toBe('Castor 125 mm, with brake')
    fill('quantity', '12')
    await settle(2)
    await send('#count-stock')
    expect(engine.store.tables.bins.find((bin) => bin.id === 'A-05-3')).toMatchObject({ item: 'CS-125', quantity: 12, state: 'free' })
    expect(read(panel())).toContain('Castor 125 mm, with brake')
  })
  test('what the truck brings tomorrow stands at its place, and nothing else is offered for it', async () => {
    const { root, engine } = await open('/stock?view=places&item=E-01-1')
    await press(button('Move', panel()))
    const to = document.querySelector<HTMLInputElement>('#move-stock [role="combobox"]')!
    to.focus()
    to.value = 'A-05-3'
    to.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(4)
    key(to, 'Enter')
    await settle(4)
    await send('#move-stock')
    expect(engine.store.tables.transfers.at(-1)).toMatchObject({ to: 'A-05-3', done: false })
    expect(read(cell(root, 'A-05-3'))).toBe('+10AC-650')
    await press(cell(root, 'A-05-3'))
    expect(read(panel())).toContain('The truck brings 10 pcs Lifting column, 650 mm from E-01-1 on 13 Jan.')
    expect(button('Put something here', panel())).toBeUndefined()
  })
  test('a search and a state go together, in the words below and in the address', async () => {
    const { root, router } = await open('/stock?view=places&search=AC-650&state=inspection')
    expect(read(root.querySelector('.nothing'))).toContain('Nothing that matches "AC-650" is under "In inspection"')
    await press(button('Show every state', root))
    expect(router.currentRoute.value.query).toEqual({ view: 'places', search: 'AC-650' })
  })
  test('nothing matches: it says so and clears', async () => {
    const { root, router } = await open('/stock?view=places&search=forklift')
    expect(read(root.querySelector('.nothing'))).toContain('No item, place or lot matches "forklift"')
    await press(button('Clear search', root))
    expect(router.currentRoute.value.query['search']).toBeUndefined()
  })
})
