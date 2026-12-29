// A morning at the dock: a truck is counted with one tap, a scanner finds the way, what is missing or
// damaged is said, and a lost connection stops nobody.
import { describe, expect, test } from 'bun:test'
import { LiveConnection, NetworkError } from '@/api/runtime'
import { settle } from '../../../../../scripts/test/mount'
import { button, enter, key, opens, press, read, readIt, text, texts } from '../testing'

const open = opens('/receiving')
const field = (root: ParentNode, name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
const go = (root: ParentNode): HTMLElement => root.querySelector<HTMLElement>('.ui-pane-foot .go')!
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
    expect([field(root, 'count-CS-125').closest<HTMLElement>('[data-size]')?.dataset['size'], field(root, 'place-CS-125').closest<HTMLElement>('[data-size]')?.dataset['size']]).toEqual(['xl', 'xl'])
  })

  test('one tap books it in, says what it was for and goes on to the next truck; Undo puts it back', async () => {
    const { root, engine, router } = await open('/receiving/PO-3318')
    const before = structuredClone(engine.store.tables)
    expect(read(go(root))).toStartWith('Book in 60 pcs')
    await press(go(root))
    expect(text(root, '.goes')).toBe('Assembly of MO-2211 can start on 19 Jan.SO-4124 for Hartlage Tools ships on 21 Jan, as promised.')
    // When it was booked in is said once, in the head. MO-2217 needs castors, too, but never had to wait for these.
    expect(text(root, '.ui-pane-head')).toContain('booked in at 08:10')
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
    // The second half of a double press is not about a line that nobody has looked at.
    await press(go(root))
    expect(engine.context.shown('purchases', 'PO-3312').status).toBe('arrived')
    await readIt()
    await enter(field(root, 'count-FK-8'), '80')
    expect(text(root, '.rest legend, .rest .ui-field__label')).toBe('20 pcs Fixing kit M8 are missing')
    expect(read(go(root))).toStartWith('Book in 2 items')
    await press(go(root))
    expect(engine.store.tables.purchases.find((each) => each.id === 'PO-3312')).toMatchObject({ status: 'ordered', lines: [{ received: 200 }, { received: 80 }] })
    expect(text(root, '.done')).toBe('What came is in the racks.')
    expect(text(root, '.rest')).toStartWith('20 pcs Fixing kit M8 still to come')
  })

  test('two items that are short are asked for one by one: the feet come later, the kits do not come', async () => {
    const { root, engine } = await open('/receiving/PO-3312')
    await enter(field(root, 'count-LF-M10'), '190')
    await press(go(root))
    await readIt()
    await enter(field(root, 'count-FK-8'), '99')
    expect(texts(root, '.rest legend, .rest .ui-field__label')).toEqual(['10 pcs Levelling foot M10 are missing', '1 pc Fixing kit M8 is missing'])
    await press(root.querySelector<HTMLElement>('[name="rest-FK-8"][value="close"]'))
    // The order stays open for the feet.
    expect(texts(root, '.rest > *')[1]).toEndWith('They do not comeNettbrook Fasteners does not bill them.')
    await press(go(root))
    expect(engine.store.tables.purchases.find((each) => each.id === 'PO-3312')).toMatchObject({ status: 'ordered', lines: [{ item: 'LF-M10', quantity: 200, received: 190 }, { item: 'FK-8', quantity: 99, received: 99 }] })
  })

  test('folded, a line says where the damaged ones go, too', async () => {
    const { root } = await open('/receiving/PO-3312')
    await press(field(root, 'damaged-LF-M10'))
    await press(go(root))
    expect(text(root, '[data-line="LF-M10"] .summary')).toMatch(/^199 pcs, A-01-1\s?1 pc damaged, A-0\d-\d$/)
  })

  test('damaged ones that need two places have two that are chosen one by one', async () => {
    const { root, engine } = await open('/receiving/PO-3309')
    await press(root.querySelector<HTMLElement>('[data-action="registerArrival"]'))
    await press(field(root, 'damaged-TP-1500'))
    await enter(field(root, 'bad-TP-1500'), '20')
    expect(texts(root, '.damage label').filter((label) => label.endsWith('apart in'))).toEqual(['16 pcs apart in', '4 pcs apart in'])
    const first = field(root, 'apart-TP-1500').value
    const second = field(root, 'apart-TP-1500-2')
    second.focus()
    second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await settle(8)
    const other = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => !option.textContent!.includes(second.value))!
    const chosen = /[A-Z]-\d\d-\d/.exec(other.textContent!)![0]
    await press(other)
    expect([field(root, 'apart-TP-1500').value, field(root, 'apart-TP-1500-2').value]).toEqual([first, chosen])
    expect(engine.context.shown('purchases', 'PO-3309').status).toBe('arrived')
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

  test('damaged ones without a number are asked for, not booked as good', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    await press(field(root, 'damaged-CS-125'))
    await enter(field(root, 'bad-CS-125'), '')
    await press(go(root))
    expect(text(root, '.ui-pane-foot [role="alert"]')).toBe('Enter how many of the 60 pcs Castor 125 mm, with brake are damaged.')
    expect(engine.context.shown('purchases', 'PO-3318').status).toBe('arrived')
  })

  test('a slow line books one delivery once, whatever one does meanwhile', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    await enter(field(root, 'count-CS-125'), '50')
    engine.show('slow')
    go(root).click()
    await settle(4)
    expect(field(root, 'count-CS-125').closest('[inert]')).not.toBeNull()
    // A scan that was on its way already.
    await enter(field(root, 'count-CS-125'), '49')
    go(root).click()
    await new Promise((resolve) => setTimeout(resolve, 5_500))
    expect(engine.store.tables.purchases.find((each) => each.id === 'PO-3318')?.lines[0]?.received).toBe(50)
    expect(engine.store.tables.history.filter((entry) => entry.kind === 'booked' && entry.records.includes('PO-3318'))).toHaveLength(1)
  }, 20_000)

  test('what is more than ordered is named for every item of it', async () => {
    const { root } = await open('/receiving/PO-3312')
    await enter(field(root, 'count-LF-M10'), '210')
    await press(go(root))
    await readIt()
    await enter(field(root, 'count-FK-8'), '105')
    await press(go(root))
    expect(text(document, 'dialog[open]')).toContain('That is 10 pcs Levelling foot M10 and 5 pcs Fixing kit M8 more than PO-3312 asks for.')
  })

  test('a count that was begun is still there after a look at another truck', async () => {
    const { root, go: visit } = await open('/receiving/PO-3312')
    await enter(field(root, 'count-LF-M10'), '190')
    await visit('/')
    await visit('/receiving/PO-3312')
    expect(field(root, 'count-LF-M10').value).toBe('190')
  })
})

describe('nothing is booked that nobody has seen', () => {
  const phone = (): (() => void) => {
    const before = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => 390 })
    return () => Object.defineProperty(Element.prototype, 'clientWidth', before)
  }
  const send = (): Promise<void> => key('Enter', { ctrlKey: true })

  test('Ctrl and Enter book the delivery that is open, and none behind the list of a phone', async () => {
    const wide = phone()
    try {
      const { root, engine, go: visit } = await open()
      await send()
      expect(engine.context.shown('purchases', 'PO-3318').status).toBe('arrived')
      await visit('/receiving/PO-3318')
      expect(field(root, 'count-CS-125').value).toBe('60')
      await send()
      expect(engine.context.shown('purchases', 'PO-3318').status).toBe('received')
    } finally { wide() }
  })

  test('a text that is no number is asked about, also by keys: the number that stood there before is not booked', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    const count = field(root, 'count-CS-125')
    count.focus()
    count.value = 'forty'
    count.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(2)
    await send()
    expect(engine.context.shown('purchases', 'PO-3318').status).toBe('arrived')
    expect(text(root, '.ui-pane-foot [role="alert"]')).toBe('Enter how many Castor 125 mm, with brake came.')
  })
})

describe('a scan', () => {
  test('that was typed and not entered is taken first, and nothing is booked with that press', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    const scanned = root.querySelectorAll<HTMLInputElement>('[name="scan"]')[1]!
    for (const send of [() => key('Enter', { ctrlKey: true }), () => press(go(root))]) {
      await enter(scanned, '50')
      await send()
      // Also not with the second half of a double press.
      await send()
      expect([field(root, 'count-CS-125').value, scanned.value, engine.context.shown('purchases', 'PO-3318').status]).toEqual(['50', '', 'arrived'])
      expect(text(root, '.rest legend, .rest .ui-field__label')).toBe('10 pcs are missing')
      await enter(field(root, 'count-CS-125'), '60')
      await readIt()
    }
  })

  test('of a place is for the damaged ones when all of them are', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    await press(field(root, 'damaged-CS-125'))
    await enter(field(root, 'bad-CS-125'), '60')
    await scan(root, 'A-03-1')
    expect(field(root, 'apart-CS-125').value).toBe('A-03-1')
    await press(go(root))
    expect(engine.store.tables.bins.filter((bin) => bin.lot === 'PO-3318').map(({ id, state, quantity }) => [id, state, quantity])).toEqual([['A-03-1', 'inspection', 60]])
  })
})

describe('an order that comes in parts', () => {
  /** The part that comes by express, and what stays on its day. */
  async function first() {
    const world = await open('/receiving')
    world.engine.store.update('purchases', 'PO-3307', { status: 'arrived', dock: 3, arrivedAt: '2027-01-12T06:40:00.000Z', lines: [{ item: 'AC-650', quantity: 30, price: 118.4, due: 0 }, { item: 'AC-650', quantity: 10, price: 118.4, due: 10 }] })
    await settle(12)
    await world.go('/receiving/PO-3307')
    return world
  }
  test('is counted against what is on the truck, and what comes on another day is said', async () => {
    const { root, engine } = await first()
    expect(field(root, 'count-AC-650').value).toBe('30')
    expect(text(root, '[data-line="AC-650"]')).toContain('30 pcs now, 10 pcs on 26 Jan')
    await press(go(root))
    expect(engine.store.tables.purchases.find((each) => each.id === 'PO-3307')).toMatchObject({ status: 'ordered', lines: [{ received: 30, due: 0 }, { quantity: 10, received: 0, due: 10 }] })
    expect(engine.context.shown('purchases', 'PO-3307').due).toStartWith('2027-01-26')
  })
})

describe('the docks', () => {
  test('are free again as soon as a truck is booked in', async () => {
    const { root, engine, go: visit } = await open('/receiving/PO-3318')
    const { dock } = engine.context.shown('purchases', 'PO-3318')
    await press(go(root))
    await visit('/receiving/PO-3309')
    expect(root.querySelector<HTMLInputElement>(`[name="dock"][value="${dock}"]`)!.disabled).toBe(false)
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
  test('reads a number as a number, and takes no place another item of the delivery goes to', async () => {
    const { root } = await open('/receiving/PO-3318')
    await scan(root, '12')
    expect(field(root, 'count-CS-125').value).toBe('12')
    const two = await open('/receiving/PO-3312')
    const place = field(two.root, 'place-LF-M10').value
    await press(go(two.root))
    await readIt()
    await scan(two.root, place)
    expect(text(two.root, '.scan [role="alert"], .scan .ui-field__error')).toContain(`${place} is taken: Levelling foot M10 of this delivery goes there.`)
  })
  test('opens nothing by chance: two deliveries with the same item stay in the list, the one at the gate goes first', async () => {
    const { root, engine, router } = await open()
    const { path } = router.currentRoute.value
    await scan(root, 'AC-650', 0)
    expect(router.currentRoute.value.path).toBe(path)
    expect(texts(root, '.scan [role="alert"], .scan .ui-field__error')[0]).toBe('2 deliveries have "AC-650". Choose one.')
    expect(texts(root, '.ui-item-list [data-row^="PO-"]').map((row) => /PO-\d+, 40 pcs/.exec(row)?.[0])).toEqual(['PO-3307, 40 pcs', 'PO-3321, 40 pcs'])
    engine.store.update('purchases', 'PO-3321', { status: 'arrived', dock: 3, arrivedAt: '2027-01-12T06:40:00.000Z' })
    await settle(12)
    await scan(root, 'AC-650', 0)
    expect(router.currentRoute.value.path).toBe('/receiving/PO-3321')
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
    expect(text(root, '.done')).toBe('Assembly of MO-2211 can start on 19 Jan.')
  })
  test('without a connection the dock opens with what was read before, a view nobody has opened says that it cannot, and both go on with the line', async () => {
    const { root, engine, go: to } = await open('/')
    engine.show('offline')
    await settle(8)
    await to('/receiving/PO-3318')
    expect(texts(root, '.ui-item-list h2')).toEqual(['At the gate2', 'Still to come today1', 'Overdue1', 'Later4'])
    expect(field(root, 'count-CS-125').value).toBe('60')
    await to('/purchasing')
    expect(root.textContent).not.toContain('The orders could not be read')
    await new Promise((resolve) => setTimeout(resolve, 2_050))
    await settle(8)
    expect(root.textContent).toContain('The orders could not be read')
    engine.show('normal')
    for (let round = 0; round < 40 && root.textContent!.includes('could not be read'); round += 1) await new Promise((resolve) => setTimeout(resolve, 100))
    expect(root.textContent).not.toContain('could not be read')
    expect(root.textContent).toContain('Lifting column, 650 mm')
  })
  test('a service brings nothing to the gate', async () => {
    const { root, engine } = await open()
    engine.store.update('purchases', 'PO-3326', { status: 'ordered' })
    await settle(12)
    expect(root.querySelector('[data-row="PO-3326"]')).toBeNull()
    expect(root.querySelector('[data-row="PO-3318"]')).not.toBeNull()
  })
  test('what waits for the line shows what was counted, the damaged ones too', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    await press(field(root, 'damaged-CS-125'))
    await enter(field(root, 'bad-CS-125'), '4')
    engine.show('offline')
    await settle(8)
    await press(go(root))
    expect(texts(root, '.held li')).toEqual(['56 pcs Castor 125 mm, with brakeA-05-1', expect.stringMatching(/^4 pcs Castor 125 mm, with brakeDamaged, apart in /) as unknown as string])
    // It never went out: it can be counted again.
    await press(button('Count again'))
    expect(field(root, 'bad-CS-125').value).toBe('4')
  })
  test('an answer that was lost is asked for again, and the delivery is booked once', async () => {
    const { root, engine } = await open('/receiving/PO-3318')
    const call = LiveConnection.prototype.call
    LiveConnection.prototype.call = async function (this: LiveConnection, ...given: Parameters<typeof call>) {
      await call.apply(this, given)
      throw new NetworkError('the line went after the call had arrived')
    } as unknown as typeof call
    await press(go(root))
    LiveConnection.prototype.call = call
    expect(text(root, '.ui-banner')).toContain('No answer has come yet. It is sent again by itself and booked in once.')
    // It may have arrived: taken back, nobody would know.
    expect(button('Count again', root)).toBeUndefined()
    await press(button('Send now', root))
    expect(engine.context.shown('purchases', 'PO-3318').status).toBe('received')
    expect(engine.store.tables.history.filter((entry) => entry.kind === 'booked' && entry.records.includes('PO-3318'))).toHaveLength(1)
    expect(root.querySelector('.ui-banner')).toBeNull()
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
