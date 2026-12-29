// ListPage mounted (D69): the empty table tells a first run from a filtered list, and never in a frame
// while the list still shows the query before; a new customer ends on its row, or in a way to it; the question
// before a delete, what of many was refused, and where the focus goes; handing over and back; the preview
// where there is room. jsdom lays nothing out, so the width comes from here.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { calls, getCustomersSum, live, type CustomersFilter } from '../../demo/src/fake/api'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { Refusal } from '../../demo/src/fake/query'
import { starter } from '../../demo/src/fake/starter'
import { key, mount, settle } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import { setClock } from '../../ui/now'
import { toasts } from '../../ui/Toast/toast'
import { provideUndo } from '../../ui/undo'
import { forgetWays, wayOf } from '../../ui/way'
import ListPage from './ListPage.vue'

const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
let width = 0
beforeEach(() => {
  width = 0
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => width })
})
afterEach(() => {
  Object.defineProperty(Element.prototype, 'clientWidth', own)
  toasts.splice(0)
  forgetWays()
})

/** Mounts the page at `url` with the first `keep` customers of the store; the harness router has a catch-all only. */
async function open(url: string, keep = 30, world?: Parameters<typeof mount>[3]) {
  let router!: Router
  const ready = ref(false)
  const view = mount(defineComponent({
    setup() {
      router = useRouter()
      provideUndo()
      const empty = { render: () => null }
      router.addRoute({ name: 'customers.list', path: '/customers', component: empty })
      router.addRoute({ name: 'customers.detail', path: '/customers/:id', component: empty })
      return () => (ready.value ? h(ListPage as Component) : null)
    },
  }), () => ({}), {}, world)
  const { root, engine } = view
  for (const customer of engine.store.tables.customers.slice(keep)) engine.store.remove('customers', customer.id)
  await router.push(url)
  ready.value = true
  await settle(8)
  const rows = () => [...root.querySelectorAll<HTMLElement>('.ui-table__row')]
  const names = () => rows().map((row) => row.querySelector('th')!.textContent!.trim())
  return {
    root, engine, router, rows, names, pair: view.pair, connection: view.pair.value.connection,
    row: (name: string) => rows().find((row) => row.querySelector('th')!.textContent!.trim() === name)!,
    empty: () => root.querySelector('.ui-empty-state__title')?.textContent,
    here: () => router.currentRoute.value,
    /** The page as the router would put it there and take it away. */
    show: (is: boolean) => { ready.value = is },
  }
}
type View = Awaited<ReturnType<typeof open>>
const buttonNamed = (parent: ParentNode, text: string) => [...parent.querySelectorAll<HTMLElement>('button, a')].find((button) => button.textContent?.trim() === text)!
const question = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[role="alertdialog"]')].at(-1)!
/** Until `is` holds, a second at most: a dialog leaves in frames, a new row has to stand still first. */
async function until(is: () => unknown): Promise<void> {
  for (let wait = 0; wait < 50 && !is(); wait++) {
    await Bun.sleep(20)
    await settle(1)
  }
}
async function press(element: Element, init: MouseEventInit = {}): Promise<void> {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }))
  await settle(6)
}

async function create({ root }: View, name: string): Promise<void> {
  await press(root.querySelector(':is(.ui-page-header, .ui-empty-state) [data-action="createCustomer"]')!)
  const form = root.querySelector('dialog[open] form')!
  for (const [field, value] of [['name', name], ['email', 'first@customer.example']] as const) {
    const input = form.querySelector<HTMLInputElement>(`input[name="${field}"]`)!
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const country = form.querySelector<HTMLSelectElement>('select[name="country"]')!
  country.value = 'DE'
  country.dispatchEvent(new Event('change', { bubbles: true }))
  form.dispatchEvent(new Event('submit', { cancelable: true }))
  await until(() => toasts.length > 0)
}

test('no customers: a search says what was not found, the empty list says what it is for and takes the first one', async () => {
  const view = await open('/customers?search=nobody', 0)
  expect(view.empty()).toBe('Nothing matches “nobody”')
  const said: (string | undefined)[] = []
  const observer = new MutationObserver(() => said.push(view.empty() ?? undefined))
  observer.observe(view.root, { childList: true, subtree: true, characterData: true })
  await press(buttonNamed(view.root, 'Clear search'))
  observer.disconnect()
  expect([view.here().query['search'], view.empty()]).toEqual([undefined, 'No customers yet'])
  // One way to begin, and nothing to search or to filter.
  expect([view.root.querySelectorAll('button:not(dialog *)').length, view.root.querySelector('.ui-tabs, [role="search"], table[role]')]).toEqual([1, null])
  // Never both at once, and no other words on the way.
  expect(new Set(said.filter((text) => text !== undefined))).toEqual(new Set(['Nothing matches “nobody”', 'No customers yet']))
  await create(view, 'First Customer Ltd')
  expect(view.names()).toEqual(['First Customer Ltd'])
  expect(document.activeElement?.textContent).toBe('First Customer Ltd')
  // A view without rows is no first run.
  await view.router.push('/customers?tab=churned')
  await settle(8)
  expect(view.empty()).toBe('No customer here at the moment')
})

test('the sentence under the title counts who came this month, whatever the view and the search leave', async () => {
  const view = await open('/customers?tab=churned&search=nobody', 500)
  const first = new Date()
  first.setDate(1)
  first.setHours(0, 0, 0, 0)
  const fresh = () => view.engine.store.tables.customers.filter(({ createdAt }) => new Date(createdAt) >= first)
  // On the first of a month nobody would have come yet.
  const { store } = view.engine
  for (const { id } of store.tables.customers.slice(0, 2)) store.update('customers', id, { createdAt: new Date().toISOString() })
  await settle(8)
  const month = new Intl.DateTimeFormat('en', { month: 'long' }).format(first)
  const said = () => view.root.querySelector('.ui-page-header__subtitle')?.textContent
  expect(fresh().length).toBeGreaterThan(1)
  expect(said()).toBe(`${fresh().length} are new in ${month}.`)
  // It leads to exactly those, and the focus stays on it.
  const link = view.root.querySelector<HTMLElement>('.ui-page-header__subtitle a')!
  link.focus()
  link.click()
  await settle(10)
  expect(view.router.currentRoute.value.fullPath).toBe('/customers?createdAt=thisMonth')
  expect(view.root.querySelectorAll('tbody [data-key]')).toHaveLength(fresh().length)
  expect(document.activeElement).toBe(link)
  for (const { id } of fresh()) view.engine.store.remove('customers', id)
  await settle(8)
  expect(said()).toBe(`Nobody is new in ${month} yet.`)
})

test('a new customer ends on its row; where a filter keeps it out, the toast leads to it', async () => {
  const view = await open('/customers')
  await create(view, 'Kaffeerad')
  expect([view.names()[0], document.activeElement?.textContent, toasts[0]?.action]).toEqual(['Kaffeerad', 'Kaffeerad', undefined])
  toasts.splice(0)
  await view.router.push('/customers?country=AT')
  await settle(8)
  await create(view, 'Kaffeekahn')
  await until(() => !view.names().includes('Kaffeekahn')) // livewire shows it everywhere first
  expect(view.names()).not.toContain('Kaffeekahn')
  toasts[0]!.action!.run()
  await settle(6)
  expect([view.here().name, view.engine.store.tables.customers.at(-1)!.name]).toEqual(['customers.detail', 'Kaffeekahn'])
  expect(view.here().params['id']).toBe(view.engine.store.tables.customers.at(-1)!.id)
})

test('without a page of its own a new customer has the focus on its row', async () => {
  const written = { ...(await import('./customers.list')) }
  await mock.module('./customers.list', () => ({ ...written, hasDetail: false }))
  try {
    const view = await open('/customers')
    expect(view.root.querySelector('tbody th a')).toBe(null)
    await create(view, 'Kaffeerad')
    expect(document.activeElement).toBe(view.row('Kaffeerad'))
  } finally {
    await mock.module('./customers.list', () => written)
  }
})

test('whoever opens another customer while the new one is on its way keeps that one', async () => {
  width = 1100
  const view = await open('/customers')
  const [first, second] = view.names() as [string, string]
  await press(view.row(first).querySelector('td:last-of-type')!.previousElementSibling!)
  const query = view.connection.query.bind(view.connection)
  let answer = (): void => {}
  view.connection.query = (async (...args: Parameters<typeof query>) => { await new Promise<void>(done => (answer = done)); return query(...args) }) as typeof query
  const created = create(view, 'Kaffeekahn')
  await until(() => view.engine.store.tables.customers.length === 31 && view.root.querySelector('dialog[open]') === null)
  const { id } = view.engine.store.tables.customers.find(({ name }) => name === second)!
  await press(view.row(second).querySelector('td:last-of-type')!.previousElementSibling!)
  answer()
  await created
  expect([view.here().query['item'], toasts[0]!.action?.label]).toEqual([id, 'Open'])
})

test('deleting several asks once, tries again what was refused, and the focus goes on in the list', async () => {
  const view = await open('/customers')
  const [first, second, third, fourth] = view.names() as [string, string, string, string]
  const call = view.connection.call.bind(view.connection)
  let refuse = 1
  let asked = 0
  view.connection.call = ((...args: Parameters<typeof call>) => {
    if (args[0] !== calls.deleteCustomer) return call(...args)
    asked += 1
    return refuse-- > 0 ? Promise.reject(Object.assign(new Error('no'), { status: 409, code: 'conflict' })) : call(...args)
  }) as typeof call
  for (const name of [second, third]) await press(view.row(name).querySelector('.ui-table__select input')!)
  await press(view.root.querySelector('[data-selecting] [data-action="deleteCustomer"]')!)
  expect(question().querySelector('.ui-dialog__title')!.textContent).toBe('Delete 2 customers?')
  expect(question().textContent).toContain(`These are ${second} and ${third}.`)
  const go = question().querySelector<HTMLElement>('[data-action="deleteCustomer"]')!
  await press(go)
  // One went, the other one was refused: the question stays, says why, and asks for that one only.
  expect([question().open, question().querySelector('[role="alert"]') !== null, view.engine.store.tables.customers.length]).toEqual([true, true, 29])
  expect([question().querySelector('.ui-dialog__title')!.textContent, go.textContent]).toEqual([`Delete ${second}?`, 'Delete customer'])
  expect(question().textContent).toContain('1 of 2 are deleted.')
  await press(go)
  await until(() => toasts.length > 0)
  expect([asked, view.engine.store.tables.customers.length, toasts[0]!.message]).toEqual([3, 28, '2 customers deleted'])
  expect(view.names().slice(0, 2)).toEqual([first, fourth])
  expect(document.activeElement?.closest('[data-key]')).toBe(view.row(fourth))
})

test('ticked over two pages and deleted: none of them is ticked any more', async () => {
  const view = await open('/customers')
  const tick = async () => { view.rows()[0]!.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(); await settle() }
  await tick()
  view.root.querySelector<HTMLElement>('[aria-label="Next"]')!.click()
  await settle(8)
  await tick()
  expect(view.root.querySelector('.ui-selection-bar__words')!.textContent).toBe('2 selected, 1 not shown')
  buttonNamed(view.root.querySelector('.ui-selection-bar')!, 'Delete').click()
  await settle()
  buttonNamed(question(), 'Delete 2 customers').click()
  // The bar fades out.
  await until(() => toasts.length > 0 && view.root.querySelector('.ui-selection-bar') === null)
  expect([view.engine.store.tables.customers.length, view.root.querySelectorAll('.ui-selection-bar').length]).toEqual([28, 0])
})

test('deleting one names it, and Cancel changes nothing', async () => {
  const view = await open('/customers')
  const [first, second] = view.names() as [string, string]
  const remove = () => press(view.row(first).querySelector('.ui-menu [data-action="deleteCustomer"]')!)
  await remove()
  expect(question().querySelector('.ui-dialog__title')!.textContent).toBe(`Delete ${first}?`)
  await press(buttonNamed(question(), 'Cancel'))
  expect(view.engine.store.tables.customers).toHaveLength(30)
  await until(() => !document.querySelector('dialog[open]'))
  await remove()
  await press(question().querySelector('[data-action="deleteCustomer"]')!)
  await until(() => toasts.length > 0)
  expect([view.names()[0], toasts[0]!.message]).toEqual([second, `${first} deleted`])
})

test('an export that did not come says why in a sentence, not in the words of the browser', async () => {
  const view = await open('/customers')
  view.pair.value.client.download = () => Promise.reject(new TypeError('Failed to fetch'))
  for (const row of view.rows().slice(0, 2)) await press(row.querySelector('.ui-table__select input')!)
  await press(buttonNamed(view.root.querySelector('[data-selecting]')!, 'Export'))
  await until(() => toasts.length > 0)
  expect([toasts[0]!.message, toasts[0]!.detail]).toEqual(['The export did not come', 'The server did not answer. Check the connection and try again.'])
})

test('an export has the order of the list on screen', async () => {
  const view = await open('/customers?sort=-waiting')
  const asked: unknown[] = []
  view.pair.value.client.download = ((_: unknown, query: { sort?: unknown }) => { asked.push(query.sort); return Promise.reject(new TypeError('enough')) }) as never
  for (const row of view.rows().slice(0, 2)) await press(row.querySelector('.ui-table__select input')!)
  await press(buttonNamed(view.root.querySelector('[data-selecting]')!, 'Export'))
  await until(() => toasts.length > 0)
  await view.router.push('/customers')
  await settle(8)
  await press(buttonNamed(view.root.querySelector('[data-selecting]')!, 'Export'))
  await until(() => toasts.length > 1)
  expect(asked).toEqual([['-waiting'], ['-activeAt']])
})

test('who is ticked while a hand-over is on its way stays ticked', async () => {
  const view = await open('/customers')
  const boxes = () => view.rows().map((row) => row.querySelector<HTMLInputElement>('.ui-table__select input')!)
  for (const box of boxes().slice(0, 2)) await press(box)
  buttonNamed(view.root.querySelector('[data-selecting]')!, 'Bo Li').click()
  boxes()[2]!.click()
  await until(() => toasts.length > 0)
  await settle(4)
  expect(boxes().slice(0, 3).map(({ checked }) => checked)).toEqual([false, false, true])
})

test('with the first of a month nobody is new yet', async () => {
  const view = await open('/customers')
  const at = new Date()
  const next = new Date(at.getFullYear(), at.getMonth() + 1, 1, 9)
  try {
    setClock(() => next.getTime())
    await settle(8)
    expect(view.root.querySelector('.ui-page-header__subtitle')!.textContent).toContain(`Nobody is new in ${new Intl.DateTimeFormat('en', { month: 'long' }).format(next)} yet.`)
  } finally { setClock() }
})

test('ticked customers go to another colleague without a question, and back', async () => {
  const view = await open('/customers')
  const [first, second] = view.rows().map((row) => row.dataset['key']!) as [string, string]
  const owners = () => [first, second].map((id) => view.engine.store.tables.customers.find((customer) => customer.id === id)!.owner)
  const before = owners()
  for (const row of view.rows().slice(0, 2)) await press(row.querySelector('.ui-table__select input')!)
  await press(buttonNamed(view.root.querySelector('[data-selecting]')!, 'Bo Li'))
  await until(() => toasts.length > 0)
  expect(owners()).toEqual(['usr-8', 'usr-8'])
  expect(toasts[0]!.message).toContain('Bo Li')
  // A colleague takes one of them over meanwhile: the way back leaves that.
  view.engine.store.update('customers', first, { owner: 'usr-3' })
  toasts[0]!.action!.run()
  await until(() => owners()[1] === before[1])
  expect(owners()).toEqual(['usr-3', before[1]!])
})

test('with room a press shows the customer beside the list, the arrows go on, and it stays over another page of the list', async () => {
  width = 1100
  const view = await open('/customers')
  const [first, second] = view.names() as [string, string]
  const beside = () => view.root.querySelector('aside h2')?.textContent
  await press(view.row(first).querySelector('td:last-of-type')!.previousElementSibling!)
  expect([beside(), view.here().path, view.here().query['item'], view.row(first).getAttribute('aria-current')]).toEqual([first, '/customers', view.row(first).dataset['key'], 'true'])
  // The names get the room of the menus.
  expect(view.root.querySelectorAll('.ui-table__row [aria-haspopup="menu"]')).toHaveLength(0)
  key(document.activeElement!, 'ArrowDown')
  await settle(6)
  expect(beside()).toBe(second)
  await press(view.root.querySelector('.ui-pagination [aria-label="Next"]')!)
  await until(() => view.rows().length === 5)
  expect([beside(), view.here().query['page']]).toEqual([second, '2'])
  await press(view.root.querySelector('aside [aria-label="Close"]')!)
  await until(() => beside() === undefined)
  expect(view.root.querySelectorAll('.ui-table__row [aria-haspopup="menu"]')).toHaveLength(5)
  // The page of a record goes through this list.
  expect(wayOf('customers')).toMatchObject({ before: 25, total: 30, address: '/customers?page=2' })
})

test('with room an arrow key shows the next customer beside the list, as a press does, and Enter leads to its page', async () => {
  width = 1100
  const view = await open('/customers')
  const stop = (at: number) => view.rows()[at]!.querySelector<HTMLElement>('a[data-stop]')!
  stop(0).focus()
  key(stop(0), 'ArrowDown')
  await settle(6)
  expect(view.here().query['item']).toBe(view.rows()[1]!.dataset['key']!)
  expect(document.activeElement).toBe(stop(1))
})

test('the preview answers the call: how late they are, in the colour of what is wrong, and the number, which can be filled in there; a press on the name leads to it as well', async () => {
  width = 1100
  const view = await open('/customers', 90)
  const customers = await view.connection.query(live.customers, { filter: { where: { field: 'late', op: 'eq', value: true } }, limit: 50 })
  const late = customers.items.find(({ name }) => view.names().includes(name))!
  await press(view.row(late.name).querySelector('a[data-stop]')!)
  const aside = () => view.root.querySelector('aside')!
  expect([aside().querySelector('h2')!.textContent, view.here().path]).toEqual([late.name, '/customers'])
  const note = aside().querySelector<HTMLElement>('.ui-figure__rest')!
  expect([note.textContent, note.dataset['tone']]).toEqual([late.lateDays === 1 ? 'One day late' : `${late.lateDays} days late`, 'danger'])
  await view.connection.call(calls.updateCustomer, { id: late.id }, { phone: '+49 30 23125 001' })
  await settle(6)
  expect(aside().querySelector('a[href^="tel:"]')!.getAttribute('href')).toBe('tel:+493023125001')
})

test('customers without a tag are a filter, too', async () => {
  const view = await open('/customers?tags=%25none', 90)
  const without = view.engine.store.tables.customers.filter(({ tags }) => tags.length === 0)
  expect(without.length).toBeGreaterThan(0)
  expect([view.root.querySelector('[data-facet="tags"]')!.textContent, view.root.querySelector('.ui-tabs a, .ui-tabs button')!.textContent]).toEqual([expect.stringContaining('No tags'), expect.stringContaining(String(without.length))])
})

test('without room a press leads to the page of the customer; a link with one open shows it over the list', async () => {
  const view = await open('/customers')
  const { key: id } = view.rows()[0]!.dataset
  await press(view.rows()[0]!.querySelector('td:nth-of-type(3)')!)
  expect(view.here().path).toBe(`/customers/${id}`)
  await view.router.push(`/customers?item=${id}`)
  await settle(8)
  expect(view.root.querySelector<HTMLDialogElement>('dialog.ui-sheet')!.open).toBe(true)
  width = 1100
  TestResizeObserver.last!.report()
})

test('a view is one press, keeps the filters and begins at the first page; its name is not in every row', async () => {
  const view = await open('/customers?page=2&country=DE', 90)
  const heads = () => [...view.root.querySelectorAll('.ui-table thead th')].map((head) => head.textContent!.trim())
  expect(heads()).toContain('Status')
  const tab = [...view.root.querySelectorAll<HTMLAnchorElement>('.ui-tabs a')].find((link) => link.textContent!.startsWith('On hold'))!
  expect(tab.getAttribute('href')).toBe('/customers?country=DE&tab=onHold')
  await view.router.push(tab.getAttribute('href')!)
  await settle(8)
  expect(view.rows().length).toBe(Number(tab.textContent!.replace(/\D/g, '')))
  expect(heads()).not.toContain('Status')
  // Nor does the picker say that it stands there.
  await press(buttonNamed(view.root, 'Columns'))
  const offered = [...document.querySelectorAll('[data-column]')].map((row) => row.getAttribute('data-column'))
  expect([offered.includes('city'), offered.includes('status')]).toEqual([true, false])
})

test('the foot is the sum of every customer the view and the filters leave, not of the rows on this page', async () => {
  const view = await open('/customers', 90)
  const euro = (value: number) => new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' }).format(value)
  const foot = () => [...view.root.querySelectorAll('.ui-table__foot .ui-table__cell[data-align="end"]')].map((cell) => cell.textContent!.trim())
  const sums = async (filter?: CustomersFilter) => {
    const { waiting, revenue } = await getCustomersSum(view.pair.value.client, filter === undefined ? {} : { filter })
    return [euro(waiting), euro(revenue)]
  }
  expect(view.rows()).toHaveLength(25)
  expect(foot()).toEqual(await sums())
  await view.router.push('/customers?tab=churned&country=DE')
  await settle(8)
  expect(foot()).toEqual(await sums({ where: { and: [{ field: 'status', op: 'eq', value: 'churned' }, { field: 'country', op: 'eq', value: 'DE' }] } }))
  // While some are ticked it is about those, and says so.
  await view.router.push('/customers')
  await settle(8)
  const boxes = view.root.querySelectorAll<HTMLInputElement>('[data-key] input[type="checkbox"]')
  const keys = [...view.root.querySelectorAll<HTMLElement>('[data-key]')].slice(0, 2).map((row) => row.dataset['key']!)
  for (const box of [boxes[0]!, boxes[1]!]) {
    box.click()
    await settle(8)
  }
  expect(foot()).toEqual(await sums({ where: { field: 'id', op: 'in', value: keys } }))
  expect(view.root.querySelector('.ui-table__foot')!.textContent).toContain('Total of the 2 selected, net')
})

test('without a connection the foot never has the sum of others than it names', async () => {
  const view = await open('/customers', 90)
  const foot = () => [...view.root.querySelectorAll('.ui-table__foot .ui-table__cell[data-align="end"]')].map((cell) => cell.textContent!.trim())
  const before = foot()
  expect(before[0]).toStartWith('€')
  view.engine.show('offline')
  await settle(8)
  expect(foot()).toEqual(before)
  view.root.querySelector<HTMLInputElement>('[data-key] input[type="checkbox"]')!.click()
  await settle(8)
  expect(foot()).toEqual(['', ''])
  expect(view.root.querySelector('.ui-table__foot')!.textContent).toContain('What they come to is not known without a connection')
})

test('who is ticked still is on the way back from the page of one of them, also when they stand on another page, and nowhere else', async () => {
  const view = await open('/customers', 90)
  const boxes = () => [...view.root.querySelectorAll<HTMLInputElement>('[data-key] input[type="checkbox"]')]
  const said = () => view.root.querySelector('.ui-selection-bar__words')?.textContent ?? ''
  boxes()[0]!.click()
  await settle()
  boxes()[1]!.click()
  await settle(8)
  const first = view.names()[0]!
  await view.router.push('/customers?page=2')
  await settle(8)
  boxes()[0]!.click()
  await settle(8)
  expect(said()).toBe('3 selected, 2 not shown')
  const away = async (...ways: string[]) => {
    await view.router.push(ways[0]!)
    view.show(false)
    await settle(2)
    for (const way of ways.slice(1)) await view.router.push(way)
    view.show(true)
    await settle(8)
  }
  // Through two of them, as with the arrows on their page.
  await away('/customers/cus-003', '/customers/cus-004', '/customers?page=2')
  expect(boxes()[0]!.checked).toBe(true)
  expect(said()).toBe('3 selected, 2 not shown')
  // The question still knows their names.
  await press(buttonNamed(view.root.querySelector('.ui-selection-bar')!, 'Delete'))
  expect(question().textContent).toContain(first)
  await press(buttonNamed(question(), 'Cancel'))
  await away('/customers/cus-003', '/orders', '/customers?page=2')
  expect(boxes().some(({ checked }) => checked)).toBe(false)
})

test('late is what is past its date: with another order that is not due yet it is a part, in the row and in the preview', async () => {
  width = 1200
  const view = await open('/customers', 90)
  const { store, context } = view.engine
  const customer = context.rows('customers').find(({ late, overdue, waiting }) => late && overdue === waiting)!
  const cell = () => view.root.querySelector(`[data-key="${customer.id}"] .late`)?.textContent
  await view.router.push(`/customers?search=${encodeURIComponent(customer.name)}`)
  await settle(8)
  expect(cell()).toBe('late')
  const another = store.tables.orders.find(({ customerId, status }) => customerId !== customer.id && status === 'shipped')!
  const due = new Date(context.clock.now() + 9 * 86_400_000).toISOString()
  store.update('orders', another.id, { customerId: customer.id, status: 'open', dueAt: due, paidAt: null, shippedAt: null })
  await settle(8)
  expect(cell()).toBe('partly late')
  await press(view.row(customer.name).querySelector('a[data-stop]')!)
  const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' }).format(customer.overdue)
  expect(view.root.querySelector('aside .ui-figure__rest')!.textContent).toMatch(new RegExp(`^\\${euro} of it up to \\d+ days late$`))
})

test('the export of the page says how many it takes, whoever is ticked', async () => {
  const view = await open('/customers?tab=onHold', 90)
  view.root.querySelector<HTMLInputElement>('[data-key] input[type="checkbox"]')!.click()
  await settle(8)
  await press(view.root.querySelector<HTMLElement>('.ui-page-header [aria-haspopup="menu"]')!)
  const n = view.engine.store.tables.customers.filter(({ status }) => status === 'onHold').length
  expect([...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent!.trim())).toContain(`Export all ${n} in the list`)
})

test('until the rows of another filter come the foot keeps the sum of those that stand there, with its own words', async () => {
  let refuse = false
  const customers = starter.tables.customers!
  const world = createFakeEngine({ ...starter, tables: { ...starter.tables, customers: { ...customers, item: (row) => { if (refuse) throw new Refusal('internal'); return row } } } }, { latency: 0 })
  const view = await open('/customers', 90, world)
  const foot = () => view.root.querySelector('.ui-table__foot')!.textContent!.trim()
  const before = foot()
  expect(before).toMatch(/^Total of 90 customers, net.*€/)
  refuse = true
  await view.router.push('/customers?country=DE')
  await settle(8)
  expect(view.rows()).toHaveLength(25)
  expect(foot()).toBe(before)
})

test('a delete that worked leaves with the words it was asked in', async () => {
  const view = await open('/customers')
  await press(view.rows()[0]!.querySelector('.ui-menu [data-action="deleteCustomer"]')!)
  const words = question().textContent
  question().querySelector<HTMLElement>('[data-action="deleteCustomer"]')!.click()
  const said = new Set<string | null>()
  const dialog = question()
  for (let look = 0; look < 40 && dialog.isConnected && dialog.open; look++) {
    said.add(dialog.textContent)
    await settle(1)
  }
  said.add(dialog.textContent)
  expect([...said]).toEqual([words])
})

test('whoever is handed over is no new customer: the sentence keeps its number', async () => {
  const view = await open('/customers', 90)
  const sentence = () => view.root.querySelector('.ui-page-header__subtitle')!.textContent!.trim()
  // On the first day of a month nobody is new yet.
  for (const { id } of view.engine.store.tables.customers.slice(-2)) view.engine.context.update('customers', id, { createdAt: view.engine.context.now() })
  await settle(4)
  const before = sentence()
  expect(before).toMatch(/^\d+ (is|are) new in/)
  const said = new Set<string>()
  const row = view.rows()[1]!
  const { owner } = view.engine.store.tables.customers.find(({ id }) => id === row.dataset['key'])!
  const other = view.engine.store.tables.users.find(({ id }) => id !== owner)!
  const call = view.connection.call(calls.updateCustomer, { id: row.dataset['key']! }, { owner: other.id })
  for (let look = 0; look < 20; look++) {
    said.add(sentence())
    await settle(1)
  }
  await call
  await settle(4)
  said.add(sentence())
  expect([...said]).toEqual([before])
})

test('of many that go the first five are named', async () => {
  const view = await open('/customers')
  for (const row of view.rows().slice(0, 8)) await press(row.querySelector('.ui-table__select input')!)
  await press(view.root.querySelector('[data-selecting] [data-action="deleteCustomer"]')!)
  expect(question().textContent).toContain(`These are ${view.names().slice(0, 5).join(', ')} and 3 more.`)
})
