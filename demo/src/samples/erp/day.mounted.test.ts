// One working day through every area: the same thing has the same number wherever it is counted, after
// each step, and Undo takes the whole day back from whatever view one stands in.
import { expect, test } from 'bun:test'
import { button, line, open, type Open, press, read, texts, undo, waits } from './testing'

const numbers = (sentence: string): number[] => [...sentence.matchAll(/(?<![-\d.,])\d+(?![-\d.,]*\d)/g)].map(Number)
const money = (sentence: string): string[] => sentence.match(/€[\d.,]+\d/g) ?? []
const tabs = (root: ParentNode): Record<string, number> => Object.fromEntries(texts(root, '.ui-page-header nav a').map((tab) => [tab.replace(/ ?\d+$/, ''), Number(/\d+$/.exec(tab)?.[0] ?? 0)]))
const rows = (root: ParentNode): number => root.querySelectorAll('tbody tr[data-row], tbody tr[data-key]').length || [...root.querySelectorAll('tbody tr')].length

/** Goes through the areas and compares what each says about the same things. */
async function agree({ root, go, engine }: Open): Promise<Record<string, number>> {
  const { context } = engine
  await go('/')
  const groups = Object.fromEntries(texts(root, '.ui-item-list h2').map((head) => [head.replace(/\d+$/, ''), Number(/\d+$/.exec(head)?.[0])]))
  const urgent = (groups['Customer orders late'] ?? 0) + (groups['Production waits'] ?? 0)
  expect(waits(root, 'Shortages')).toBe(urgent)
  const late = line(root).startsWith('Every') ? 0 : numbers(line(root))[0]!
  const lost = money(line(root))[0]

  await go('/sales')
  const sales = tabs(root)
  expect(sales['Late']).toBe(late)
  // Both say what the late ones are worth, and the open ones add up to what stands over them.
  const all = context.rows('sales').filter(({ status }) => status === 'confirmed').reduce((sum, { total }) => sum + total, 0)
  expect(money(line(root))).toEqual([`€${all.toLocaleString('en-GB', { minimumFractionDigits: 2 })}`, ...(lost === undefined ? [] : [lost])])
  expect(rows(root)).toBe(sales['Open']!)
  await go('/sales?tab=late')
  expect(texts(root, 'tbody tr').filter((row) => /SO-\d+/.test(row))).toHaveLength(late)

  await go('/receiving')
  const gate = Number(texts(root, '.ui-item-list h2').find((head) => head.startsWith('At the gate'))?.replace(/\D/g, '') ?? 0)
  expect(waits(root, 'Receiving')).toBe(gate)
  expect(context.rows('purchases').filter(({ status }) => status === 'arrived')).toHaveLength(gate)

  await go('/purchasing?tab=approve')
  const buying = tabs(root)
  expect([waits(root, 'Purchasing'), root.querySelectorAll('.ui-item-list .ui-item').length]).toEqual([buying['To approve']!, buying['To approve']!])
  await go('/purchasing?tab=open')
  expect([rows(root), line(root).startsWith('One') ? 1 : numbers(line(root))[0]]).toEqual([buying['Open orders']!, buying['Open orders']!])
  await go('/purchasing')
  expect(root.querySelectorAll('[name^="take-"]')).toHaveLength(buying['To order']!)

  await go('/production')
  const orders = context.rows('production').filter(({ state }) => state !== 'finished')
  const waiting = orders.filter(({ waitsFor }) => waitsFor.length > 0)
  expect(line(root)).toStartWith(waiting.length === 0 ? 'No order waits for parts.' : `${waiting.length} of ${orders.length} orders wait`)
  return { urgent, late, gate, approve: buying['To approve']!, open: buying['Open orders']!, low: buying['To order']!, sales: sales['Open']!, drafts: sales['Drafts']!, shipped: sales['Shipped']!, planned: orders.length }
}

test('from the first look to the last truck every count agrees, and Undo takes the whole day back', async () => {
  const app = await open()
  const { root, go, engine, router } = app
  const { history: _, notices: __, ...morning } = structuredClone(engine.store.tables)
  const start = await agree(app)
  expect(start).toEqual({ urgent: 4, late: 5, gate: 2, approve: 3, open: 8, low: 6, sales: 13, drafts: 1, shipped: 10, planned: 13 })

  // Marit finds the cheapest way out for the lifting columns, and none need to be bought on top.
  await go('/?part=AC-650')
  await press(root.querySelector<HTMLElement>('.ui-pane-foot [data-next]'))
  await press(root.querySelector<HTMLElement>('[data-action="applyFixes"]'))
  expect(await agree(app)).toEqual({ ...start, urgent: 3, late: 1, low: 5 })

  // Karim counts the castors.
  await go('/receiving/PO-3318')
  await press(root.querySelector<HTMLElement>('[data-action="bookReceipt"]'))
  expect(await agree(app)).toEqual({ ...start, urgent: 2, late: 0, low: 5, gate: 1, open: 7 })

  // An order over the limit gets its yes: it is on its way and no longer waits.
  await go('/purchasing?tab=approve&item=PO-3324')
  await press(root.querySelector<HTMLElement>('[data-answer="approve"]'))
  expect(await agree(app)).toEqual({ ...start, urgent: 2, late: 0, low: 5, gate: 1, approve: 2, open: 8 })

  // Tamara orders what cannot wait.
  await go('/purchasing')
  await press(root.querySelector<HTMLElement>('[data-action="placePurchase"]'))
  expect(await agree(app)).toEqual({ ...start, urgent: 2, late: 0, gate: 1, approve: 2, open: 9, low: 2 })

  // Jonas confirms the draft, and what is ready goes out.
  await go('/sales/SO-4140')
  await press(root.querySelector<HTMLElement>('[data-action="confirmSalesOrder"]'))
  const confirmed = await agree(app)
  expect(confirmed).toMatchObject({ late: 0, sales: 14, drafts: 0, planned: 14 })
  await go('/sales?tab=ready')
  const ready = /SO-\d+/.exec(texts(root, 'tbody tr').join(' '))![0]
  await go(`/sales/${ready}`)
  await press(root.querySelector<HTMLElement>('[data-action="shipSalesOrder"]'))
  expect(await agree(app)).toMatchObject({ late: 0, sales: 13, shipped: 11 })

  // Whatever view one stands in, each press takes one step back. In a field the keys belong to the field: at the dock,
  // where a number is awaited, it is the button in the bar.
  for (const place of ['/stock', '/production', '/', '/receiving', '/purchasing', '/sales']) {
    await go(place)
    await (place === '/receiving' ? press(root.querySelector<HTMLElement>('.undo')) : undo())
    expect(router.currentRoute.value.path).toBe(place)
  }
  const { history: ___, notices: ____, ...evening } = structuredClone(engine.store.tables)
  expect(evening).toEqual(morning)
  expect(await agree(app)).toEqual(start)
}, 60_000)

test('every number on every page leads to its record, and the record names itself in the title', async () => {
  const { root, go, router } = await open()
  const seen = new Set<string>()
  for (const place of ['/', '/?part=CS-125', '/sales/SO-4121', '/sales/SO-4140', '/production/MO-2207', '/receiving/PO-3318', '/purchasing/PO-3307', '/purchasing?tab=approve', '/stock?item=AC-650']) {
    await go(place)
    for (const link of root.querySelectorAll<HTMLAnchorElement>('main a[href]')) {
      const number = read(link)
      if (!/^(SO|MO|PO)-\d+$/.test(number) || seen.has(number)) continue
      seen.add(number)
      expect(router.resolve(link.getAttribute('href')!).params['id']).toBe(number)
    }
  }
  expect([...seen].map((number) => number.slice(0, 2)).filter((kind, index, all) => all.indexOf(kind) === index).sort()).toEqual(['MO', 'PO', 'SO'])
  for (const number of seen) {
    const area = { SO: 'sales', MO: 'production', PO: 'purchasing' }[number.slice(0, 2)]!
    await go(`/${area}/${number}`)
    expect([number, read(root.querySelector('h1')).startsWith(number), document.title.startsWith(number), root.querySelector('.ui-empty-state') === null]).toEqual([number, true, true, true])
  }
}, 60_000)

test('Back leads from a record to the list as it was left', async () => {
  const { root, go, router } = await open('/sales?tab=late')
  await press(button('Late 5', root))
  await go('/sales?tab=late&item=SO-4125')
  await go('/sales/SO-4125')
  expect(root.querySelector('.ui-page-header__up a')?.getAttribute('href')).toContain('/sales?tab=late')
  router.back()
  await new Promise((resolve) => setTimeout(resolve, 60))
  expect(router.currentRoute.value.fullPath).toBe('/sales?tab=late&item=SO-4125')
})
