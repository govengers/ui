// The sales orders on the screen: the figures agree with the plan, each step moves the order and what
// hangs on it, and the way back is there.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { button, line, opens, press, read, texts } from '../testing'

const open = opens('/sales')
const tabs = (root: ParentNode): string[] => texts(root, '.ui-page-header nav a')
const rowOf = (root: ParentNode, id: string): HTMLElement | undefined => [...root.querySelectorAll<HTMLElement>('tbody tr')].find((row) => read(row).includes(id))

test('the tabs count what the lists show, and the open ones add up', async () => {
  const { root, engine, go } = await open()
  expect(line(root)).toBe('13 open orders, €110,952.00. 5 of them will ship late.')
  expect(tabs(root)).toEqual(['Open 13', 'Late 5', 'Ready to ship 1', 'Drafts 1', 'Shipped 1'])
  expect(root.querySelectorAll('tbody tr')).toHaveLength(13)
  expect(engine.context.rows('sales').filter((order) => order.status === 'confirmed').reduce((sum, order) => sum + order.total, 0)).toBe(110_952)
  expect(read(rowOf(root, 'SO-4121'))).toContain('19 Jan28 Jan7 days late€11,784.00')
  await go('/sales?tab=late')
  expect(texts(root, 'tbody tr').map((row) => /SO-\d+/.exec(row)![0])).toEqual(['SO-4121', 'SO-4124', 'SO-4125', 'SO-4130', 'SO-4127'])
})

describe('an open order', () => {
  test('says when it ships and why, and leads to the part it waits for', async () => {
    const { root, router } = await open()
    await press(rowOf(root, 'SO-4121'))
    expect(router.currentRoute.value.query['item']).toBe('SO-4121')
    const look = document.querySelector('.look')!
    expect(read(look.querySelector('.answer'))).toBe('Ships on 28 Jan, 7 days late. Promised for 19 Jan. Lifting column, 650 mm: 10 of 16 missing until 26 Jan. Vestrup Motion moved PO-3307 from 14 Jan.')
    expect(texts(look, '.sum')).toEqual(['€10,272.00', '€1,512.00', '€11,784.00'])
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
    expect(tabs(root)).toEqual(['Open 12', 'Late 5', 'Ready to ship 0', 'Drafts 1', 'Shipped 2'])
    expect(read(document.querySelector('.ui-toast'))).toContain('SO-4141 shipped.')
  })

  test('calling one off gives its parts to the next, and Undo takes them back', async () => {
    const { root } = await open('/sales?tab=late')
    await press(rowOf(root, 'SO-4121'))
    await press(document.querySelector<HTMLElement>('.ui-detail-drawer__panel [data-action="cancelSalesOrder"]'))
    expect(read(document.querySelector('.ui-toast'))).toContain('SO-4121 cancelled. SO-4127 ships as promised again.')
    expect(tabs(root)).toContain('Cancelled 1')
    expect(tabs(root)).toContain('Late 3')
    await press(button('Undo', document))
    expect(tabs(root)).toEqual(['Open 13', 'Late 5', 'Ready to ship 1', 'Drafts 1', 'Shipped 1'])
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
})

test('an empty tab says why it is empty', async () => {
  const { root } = await open('/sales?tab=late', { show: 'empty' })
  expect(read(root.querySelector('main'))).toContain('Every open order ships as promised')
})
