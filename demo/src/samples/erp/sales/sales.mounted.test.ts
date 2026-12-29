// The sales orders on the screen: the figures agree with the plan, each step moves the order and what
// hangs on it, and the way back is there.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { button, enter, line, opens, press, read, texts } from '../testing'

const open = opens('/sales')
const tabs = (root: ParentNode): string[] => texts(root, '.ui-page-header nav a')
const rowOf = (root: ParentNode, id: string): HTMLElement | undefined => [...root.querySelectorAll<HTMLElement>('tbody tr')].find((row) => read(row).includes(id))

test('the tabs count what the lists show, and the open ones add up', async () => {
  const { root, engine, go } = await open()
  expect(line(root)).toBe('Open orders worth €111,012.70. €46,351.70 of that will ship late.')
  expect(tabs(root)).toEqual(['Open 13', 'Late 5', 'Ready to ship 1', 'Drafts 1', 'Shipped 10'])
  expect(root.querySelectorAll('tbody tr')).toHaveLength(13)
  expect(engine.context.rows('sales').filter((order) => order.status === 'confirmed').reduce((sum, order) => sum + order.total, 0)).toBe(111_012.7)
  expect(read(rowOf(root, 'SO-4121'))).toContain('Promised 19 Jan28 Jan9 days late 7741-Aretz8 WB-1500, 8 DR-4€11,792.80')
  await go('/sales?tab=late')
  expect(texts(root, 'tbody tr').map((row) => /SO-\d+/.exec(row)![0])).toEqual(['SO-4121', 'SO-4124', 'SO-4125', 'SO-4130', 'SO-4127'])
})

test('the search takes what a customer says on the phone: the thing, or his own number', async () => {
  const { root } = await open()
  const found = async (words: string): Promise<string[]> => {
    await enter(root.querySelector<HTMLInputElement>('input[type="search"]')!, words)
    await new Promise((resolve) => setTimeout(resolve, 250))
    await settle(12)
    return texts(root, 'tbody tr').flatMap((row) => /SO-\d+/.exec(row) ?? [])
  }
  expect(await found('mobile test table')).toEqual(['SO-4117', 'SO-4124', 'SO-4133'])
  for (const said of ['1500 x 750', '1500 × 750', '1500x750']) expect(await found(said)).toEqual(['SO-4121', 'SO-4125', 'SO-4127', 'SO-4139'])
  expect(await found('4500018266')).toEqual(['SO-4118'])
  for (const said of ['SO 4121', 'so4121']) expect(await found(said)).toEqual(['SO-4121'])
})

test('the file has the rows that stand there, as they are filtered', async () => {
  const { root } = await open('/sales?tab=late&search=WB-1500')
  const files: Blob[] = []
  const own = { make: URL.createObjectURL, drop: URL.revokeObjectURL }
  URL.createObjectURL = (file) => `blob:${files.push(file as Blob)}`
  URL.revokeObjectURL = () => {}
  try {
    await press(root.querySelector<HTMLElement>('.ui-page-header button[aria-haspopup]'))
    await press(button('Export as CSV'))
    const [head, ...rows] = (await files[0]!.text()).trim().split('\n')
    // The words that are there for the search alone are nothing to read.
    expect(head!.split(',')).toEqual(['id', 'customer', 'customerName', 'reference', 'contents', 'items', 'state', 'status', 'promised', 'wanted', 'earliest', 'ships', 'closedAt', 'daysLate', 'total'])
    expect(rows.map((row) => /SO-\d+/.exec(row)![0])).toEqual(texts(root, 'tbody tr').map((row) => /SO-\d+/.exec(row)![0]))
  } finally {
    Object.assign(URL, { createObjectURL: own.make, revokeObjectURL: own.drop })
  }
})

test('another tab keeps an order that it has a column for, and no other', async () => {
  const { root } = await open('/sales?sort=-total')
  const drafts = (): string => root.querySelector<HTMLAnchorElement>('.ui-page-header nav a[href*="tab=drafts"]')!.href
  expect(drafts()).toContain('sort=-total')
  await press(button('Ships', root.querySelector('thead')!))
  expect(drafts()).not.toContain('sort')
})

test('of two deliveries of one order the late one is the one that is said, with its own two days', async () => {
  const { root, engine, go } = await open()
  engine.context.update('sales', 'SO-4121', { lines: engine.store.tables.sales.find(({ id }) => id === 'SO-4121')!.lines.map((line, index) => ({ ...line, promised: index === 0 ? 5 : 14 })), promised: 14 })
  await settle(12)
  const { promised, ships, daysLate, trucks } = engine.context.shown('sales', 'SO-4121')
  expect([trucks.length, daysLate]).toEqual([2, 9])
  expect([promised, ships]).toEqual([trucks[0]!.promised, trucks[0]!.ships])
  expect(read(rowOf(root, 'SO-4121'))).toContain('9 days late one of 2 deliveries')
  await go('/sales/SO-4121')
  expect(read(root.querySelector('.answer'))).toContain('Ships on 28 Jan, 9 days late.One of 2 deliveries, promised for 19 Jan. The other one ships on 1 Feb.')
})

test('of two deliveries the packed one is shipped alone, and the page says what is left', async () => {
  const { root, engine } = await open('/sales/SO-4141')
  const [drawers, lamps] = engine.store.tables.sales.find(({ id }) => id === 'SO-4141')!.lines
  engine.context.update('sales', 'SO-4141', { promised: 14, lines: [{ ...drawers!, promised: 1 }, { ...lamps!, quantity: 60, promised: 14 }] })
  await settle(12)
  expect(read(root.querySelector('.answer h2'))).toBe('One delivery is packed and ready to ship.')
  await press(button('Ship this delivery', root))
  expect(read(document.querySelector('.ui-toast'))).toContain('One delivery of SO-4141 shipped.')
  expect(read(root.querySelector('.answer'))).toContain('Ships on 1 Feb, as promised.The other delivery has left already.')
  expect(button('Ship this delivery', root)).toBeUndefined()
  await press(button('Undo', document))
  expect(read(root.querySelector('.answer h2'))).toBe('One delivery is packed and ready to ship.')
})

test('what has left says when it did, and whether that was as promised', async () => {
  const { root } = await open('/sales?tab=shipped')
  expect(texts(root, 'thead th').slice(0, 5)).toContain('Shipped')
  expect(read(rowOf(root, 'SO-4115'))).toContain('11 Jan')
  expect(read(rowOf(root, 'SO-4115'))).toContain('as promised')
  expect(read(rowOf(root, 'SO-4111'))).toContain('5 Jan5 days late')
})

test('what is not among the open ones but has left is no spelling mistake: it says where it is, and one press leads there', async () => {
  const { root, router } = await open('/sales?search=SO-4115')
  const nothing = root.querySelector<HTMLElement>('.ui-empty-state')!
  expect(read(nothing)).toStartWith('Nothing under Open')
  expect(read(nothing)).toContain('One order under Shipped matches.')
  await press(button('Show under Shipped', nothing))
  expect(router.currentRoute.value.query).toMatchObject({ tab: 'shipped', search: 'SO-4115' })
  expect(rowOf(root, 'SO-4115')).toBeTruthy()
})

describe('an open order', () => {
  test('says when it ships and why, and leads to the part it waits for', async () => {
    const { root, router } = await open()
    await press(rowOf(root, 'SO-4121'))
    expect(router.currentRoute.value.query['item']).toBe('SO-4121')
    const look = document.querySelector('.look')!
    expect(read(look.querySelector('.answer'))).toBe('Ships on 28 Jan, 9 days late. Promised for 19 Jan. Lifting column, 650 mm: 10 of 16 missing until 26 Jan. Vestrup Motion moved PO-3307 from 14 Jan.')
    expect(texts(look, '.sum')).toEqual(['€10,276.80', '€1,516.00', '€11,792.80'])
    expect(read(look)).toContain('Silke Aretz')
    await press(look.querySelector<HTMLElement>('.help'))
    expect(router.currentRoute.value.fullPath).toBe('/?part=AC-650')
  })

  test('from a link it opens over its list, and a number nobody has says so', async () => {
    const { go } = await open('/sales?item=SO-4124')
    expect(read(document.querySelector('.look'))).toContain('Castor 125 mm, with brake: 10 of 40 missing until 20 Jan. PO-3318 stands at dock 2')
    await go('/sales?item=SO-9999')
    expect(read(document.querySelector('.ui-detail-drawer__panel'))).toContain('There is no order SO-9999')
  })
})

describe('what is done with an order', () => {
  test('shipping takes the goods from the rack and moves it to the shipped ones', async () => {
    const { root, engine } = await open('/sales?tab=ready')
    const stock = (item: string): number => engine.context.shown('items', item).hall
    const before = [stock('DR-4'), stock('LL-12')]
    await press(rowOf(root, 'SO-4141'))
    await press(document.querySelector<HTMLElement>('.ui-detail-drawer__panel [data-action="shipSalesOrder"]'))
    expect([stock('DR-4'), stock('LL-12')]).toEqual([before[0]! - 4, before[1]! - 6])
    expect(tabs(root)).toEqual(['Open 12', 'Late 5', 'Ready to ship 0', 'Drafts 1', 'Shipped 11'])
    expect(read(document.querySelector('.ui-toast'))).toContain('SO-4141 shipped.')
  })

  test('calling one off gives its parts to the next, and Undo takes them back', async () => {
    const { root } = await open('/sales?tab=late')
    await press(rowOf(root, 'SO-4121'))
    // Beside the main step stands no way to lose the order: that is in the menu of its row.
    expect(document.querySelector('.ui-detail-drawer__panel [data-action="cancelSalesOrder"]')).toBeNull()
    await press(rowOf(root, 'SO-4121')!.querySelector<HTMLElement>('.ui-table__actions button'))
    await press(button('Cancel order', document))
    expect(read(document.querySelector('.ui-toast'))).toContain('SO-4121 cancelled. SO-4127 ships as promised again.')
    expect(tabs(root)).toContain('Cancelled 1')
    expect(tabs(root)).toContain('Late 3')
    await press(button('Undo', document))
    expect(tabs(root)).toEqual(['Open 13', 'Late 5', 'Ready to ship 1', 'Drafts 1', 'Shipped 10'])
  })

  test('the chosen late ones get new dates in one step', async () => {
    const { root, engine } = await open('/sales?tab=late')
    for (const box of [...root.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]')].slice(0, 2)) await press(box)
    await press(button('Promise new dates', root))
    document.querySelector('#promise-dates')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(10)
    expect(engine.context.shown('sales', 'SO-4121').daysLate).toBe(0)
    expect(engine.context.shown('sales', 'SO-4124').daysLate).toBe(0)
    expect(tabs(root)).toContain('Late 3')
    expect(root.querySelectorAll('tbody input:checked')).toHaveLength(0)
  })

  test('what is on time again by the time it is sent is not promised a later day', async () => {
    const { root, engine } = await open('/sales?tab=late')
    await press(rowOf(root, 'SO-4121')!.querySelector<HTMLElement>('.ui-table__actions button'))
    await press(button('Promise a new date', document))
    const promise = (): HTMLElement => document.querySelector<HTMLElement>('#promise-dates')!
    expect(promise().querySelector('input')!.value).toBe('28/01/2027')
    await engine.fetch('/api/v1/calls/applyFixes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item: 'AC-650', fixes: [{ key: 'transfer' }, { key: 'express' }, { key: 'later' }] }) })
    await settle(12)
    promise().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle(12)
    expect(engine.context.shown('sales', 'SO-4121').promised).toStartWith('2027-01-19')
    expect(read(promise())).toStartWith('None of them is late any more.')
    expect(document.querySelector('[data-action="promiseNewDates"]')).toBeNull()
  })

  test('pressed twice an order is shipped once, and nothing is refused', async () => {
    const { root, engine } = await open('/sales?tab=ready')
    const before = engine.store.tables.history.filter(({ kind }) => kind === 'shipped').length
    await press(rowOf(root, 'SO-4141'))
    engine.show('slow')
    const ship = (): HTMLElement | null => document.querySelector<HTMLElement>('.ui-detail-drawer__panel [data-action="shipSalesOrder"]')
    await press(ship())
    ship()?.click()
    await new Promise((resolve) => setTimeout(resolve, 2600))
    expect(engine.store.tables.history.filter(({ kind }) => kind === 'shipped')).toHaveLength(before + 1)
    expect(texts(document, '.ui-toast')).toHaveLength(1)
    expect(read(document.querySelector('.ui-toast'))).toContain('SO-4141 shipped.')
  }, 10_000)

  test('the box of a row says whose order it is', async () => {
    const { root } = await open('/sales?tab=late')
    expect(read(rowOf(root, 'SO-4121')!.querySelector('input[type="checkbox"]')!.closest('label'))).toContain('SO-4121, Kettwich Drives')
  })

  test('one that a search has taken out of sight is still among the chosen', async () => {
    const { root } = await open('/sales?tab=late')
    const box = (order: string): HTMLInputElement => rowOf(root, order)!.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    await press(box('SO-4121'))
    await enter(root.querySelector<HTMLInputElement>('input[type="search"]')!, 'SO-4124')
    await new Promise((resolve) => setTimeout(resolve, 250))
    await settle(12)
    await press(box('SO-4124'))
    await press(button('Promise new dates', root))
    expect(read(document.querySelector('#promise-dates'))).toMatch(/SO-4121.*SO-4124/)
  })
})

test('an empty tab says why it is empty', async () => {
  const { root } = await open('/sales?tab=late', { show: 'empty' })
  expect(read(root.querySelector('main'))).toContain('Every open order ships as promised')
})
