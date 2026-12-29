// DetailPage mounted (D69): one next step that goes by the status, with a reason and a way back; the way to this
// customer's orders; a new order that begins with the last one; the details in place, with what a colleague
// changed meanwhile; to the next customer; a delete that never asks about edits to somebody who is gone (D96); and
// the picture of the place.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, type Component } from 'vue'
import { RouterView, useRouter, type Router } from 'vue-router'
import { calls, live } from '../../demo/src/fake/api'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { starter } from '../../demo/src/fake/starter'
import { key, mount, settle, type StarterEngine } from '../../scripts/test/mount'
import { toasts } from '../../ui/Toast/toast'
import { provideUndo } from '../../ui/undo'
import { forgetWays, keepWay } from '../../ui/way'
import DetailPage from './DetailPage.vue'

afterEach(() => {
  toasts.splice(0)
  forgetWays()
})

async function open(url: string, more: Record<string, unknown> = {}, engine?: StarterEngine) {
  let router!: Router
  const view = mount(defineComponent({
    setup() {
      router = useRouter()
      provideUndo()
      const empty = { render: () => null }
      router.addRoute({ name: 'customers.list', path: '/customers', component: empty })
      router.addRoute({ name: 'customers.detail', path: '/customers/:id', component: DetailPage as Component, props: (to: { params: Record<string, unknown> }) => ({ id: to.params['id'], ...more }) })
      router.addRoute({ name: 'orders.list', path: '/orders', component: empty })
      router.addRoute({ name: 'orders.detail', path: '/orders/:id', component: empty })
      return () => h(RouterView)
    },
  }), undefined, undefined, engine)
  const { root } = view
  await router.push(url)
  await settle(10)
  const button = (text: string, parent: ParentNode = root) => [...parent.querySelectorAll<HTMLElement>('button, a')].find((each) => each.textContent?.trim() === text)
  return {
    root, engine: view.engine, router, button,
    connection: view.pair.value.connection,
    title: () => root.querySelector('h1')!.textContent!.trim(),
    primary: () => root.querySelector('.ui-page-header [data-variant="primary"]')!.textContent!.trim(),
    field: (name: string) => root.querySelector<HTMLInputElement>(`.details [name="${name}"]`),
    customer: (id: string) => view.engine.store.tables.customers.find((customer) => customer.id === id),
    dialog: () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1),
  }
}
async function until(is: () => unknown): Promise<void> {
  for (let wait = 0; wait < 60 && !is(); wait++) {
    await Bun.sleep(20)
    await settle(1)
  }
}
async function press(element: Element | undefined | null): Promise<void> {
  element!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  await settle(6)
}
async function type(element: HTMLInputElement | HTMLTextAreaElement | null | undefined, value: string): Promise<void> {
  element!.value = value
  element!.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
}

test('the orders of this customer: a row leads to the order, the sum to all of theirs and to no others', async () => {
  const view = await open('/customers/cus-006')
  const own = view.engine.store.tables.orders.filter((order) => order.customerId === 'cus-006')
  const links = [...view.root.querySelectorAll<HTMLAnchorElement>('tbody a')].map((link) => link.getAttribute('href'))
  expect(links).toEqual(own.sort((one, other) => (one.createdAt < other.createdAt ? 1 : -1)).slice(0, 5).map(({ id }) => `/orders/${id}`))
  const sum = view.root.querySelector<HTMLAnchorElement>('tfoot a')!
  expect([sum.textContent, sum.getAttribute('href')]).toEqual([`All ${own.length} orders`, '/orders?customerId=cus-006'])
})

test('their column adds up: the orders on the page, the ones before them in one line, and the sum of all', async () => {
  const cents = (text: string | null | undefined): number => Math.round(Number(text!.replace(/[^0-9.-]/g, '')) * 100)
  const amounts = (view: Awaited<ReturnType<typeof open>>, rows: string): number[] => [...view.root.querySelectorAll(`${rows} [data-label="Net total"]`)].map((cell) => cents(cell.textContent))
  const view = await open('/customers/cus-006')
  const own = view.engine.store.tables.orders.filter((order) => order.customerId === 'cus-006')
  expect(own.length).toBeGreaterThan(5)
  const [rows, [sum]] = [amounts(view, 'tbody'), amounts(view, 'tfoot')]
  expect([rows.length, [...view.root.querySelectorAll('.ui-table__row th')].at(-1)!.textContent]).toEqual([6, own.length === 6 ? '1 earlier order' : `${own.length - 5} earlier orders`])
  expect([rows.reduce((all, amount) => all + amount, 0), sum]).toEqual([sum!, own.flatMap(({ lines }) => lines).reduce((all, { quantity, price }) => all + quantity * Math.round(price * 100), 0)])
})

test('a draft and a cancelled order stand in the column, but not in its sum', async () => {
  const cents = (text: string | null | undefined): number => Math.round(Number(text!.replace(/[^0-9.-]/g, '')) * 100)
  const view = await open('/customers/cus-006')
  const sum = () => cents(view.root.querySelector('tfoot [data-label="Net total"]')!.textContent)
  const [before, own] = [sum(), view.engine.store.tables.orders.filter((order) => order.customerId === 'cus-006').sort((one, other) => (one.createdAt < other.createdAt ? 1 : -1))]
  view.engine.store.update('orders', own[0]!.id, { status: 'cancelled' })
  await settle(10)
  expect(before - sum()).toBe(own[0]!.lines.reduce((all, { quantity, price }) => all + quantity * Math.round(price * 100), 0))
  expect(view.root.querySelector('tbody s')).not.toBeNull()
  expect(view.root.querySelector('tfoot')!.textContent).toContain('1 of them draft or cancelled, not in the sum')
})

test('a next customer that cannot be read is said, and the one before does not stand under their address', async () => {
  const view = await open('/customers/cus-006')
  const before = view.title()
  view.engine.show('error')
  await view.router.push('/customers/cus-007')
  await settle(10)
  expect(view.title()).not.toBe(before)
  expect(view.root.querySelector('.ui-empty-state')).not.toBeNull()
  expect(view.root.querySelector('.ui-figure, .ui-page-header [data-action]')).toBeNull()
})

test('on hold with a reason that everybody reads; the next step is another one then, and the toast takes it back', async () => {
  const view = await open('/customers/cus-006')
  expect(view.primary()).toBe('New order')
  await press([...view.root.querySelectorAll('.ui-menu [role="menuitem"]')].find((item) => item.textContent?.trim() === 'Put on hold'))
  await view.connection.call(calls.updateCustomer, { id: 'cus-006' }, { note: 'Parks in the yard.' })
  await type(view.dialog()!.querySelector('textarea'), 'The transfer came back.')
  view.dialog()!.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => toasts.length > 0)
  await settle(6)
  expect(view.customer('cus-006')).toMatchObject({ status: 'onHold', reason: 'The transfer came back.', note: 'Parks in the yard.' })
  // Both can be read: why nothing goes out to them, and what was known before.
  expect(view.root.querySelector('.details')!.textContent).toContain('Parks in the yard.')
  expect([view.primary(), view.root.querySelector('.ui-banner')?.textContent?.trim()]).toEqual(['Take off hold', 'The transfer came back.'])
  toasts[0]!.action!.run()
  await until(() => view.primary() === 'New order')
  expect(view.customer('cus-006')).toMatchObject({ status: 'active', reason: '', note: 'Parks in the yard.' })
})

test('whoever has left says at the top why, and the reason is changed in the form', async () => {
  const view = await open('/customers')
  const { id, reason } = view.engine.store.tables.customers.find(({ status }) => status === 'churned')!
  await view.router.push(`/customers/${id}`)
  await settle(10)
  expect(view.root.querySelector('.ui-banner')!.textContent!.trim()).toBe(reason)
  await press(view.button('Edit'))
  await type(view.root.querySelector<HTMLTextAreaElement>('.details [name="reason"]'), 'They closed the shop.')
  view.root.querySelector('.details form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => view.customer(id)!.reason === 'They closed the shop.')
  expect(view.customer(id)!.status).toBe('churned')
  await view.router.push('/customers/cus-006?edit=1')
  await settle(10)
  expect(view.field('reason')).toBeNull()
})

test('Cancel asks before it throws away what was typed, and closes at once when there is nothing', async () => {
  const view = await open('/customers/cus-006')
  const { name } = view.customer('cus-006')!
  expect(view.root.querySelector('.ui-page-header [data-variant="primary"]')).not.toBeNull()
  await press(view.button('Edit'))
  // Save is the one main Button now.
  expect(view.root.querySelector('.ui-page-header [data-variant="primary"]')).toBeNull()
  await press(view.button('Cancel'))
  expect([view.field('name'), view.dialog()]).toEqual([null, undefined])
  await press(view.button('Edit'))
  await type(view.field('name'), 'Another name')
  await press(view.button('Cancel'))
  await press(view.button('Keep editing', view.dialog()))
  expect(view.field('name')!.value).toBe('Another name')
  await until(() => !view.dialog())
  await press(view.button('Cancel'))
  await press(view.button('Discard', view.dialog()))
  await until(() => !view.field('name'))
  expect([view.title(), view.customer('cus-006')!.name]).toEqual([name, name])
})

test('a note that was begun waits at its customer, and one that is on its way takes nothing along that was written after it', async () => {
  const view = await open('/customers/cus-006')
  const note = () => view.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')
  await type(note(), 'Called back.')
  await view.router.push('/customers/cus-007')
  await settle(10)
  expect(note()!.value).toBe('')
  await view.router.push('/orders')
  await view.router.push('/customers/cus-006')
  await settle(10)
  expect(note()!.value).toBe('Called back.')
  view.root.querySelector('form.note')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await type(note(), 'Called back. Wants the blue ones.')
  await until(() => toasts.length > 0)
  await settle(4)
  expect([note()!.value, view.engine.store.tables.customerNotes.at(-1)]).toEqual(['Called back. Wants the blue ones.', expect.objectContaining({ customerId: 'cus-006', text: 'Called back.' })])
  await type(note(), '')
})

/** A world that refuses what is read about one customer, while it is `down`. */
function refusing(id: string, down: { now: boolean }, about = 'customers.item'): StarterEngine {
  const reads = starter.handlers.reads as Record<string, (context: typeof engine.context, parameters: Record<string, string>) => unknown>
  const read = reads[about] ?? ((context, parameters) => context.shown('customers', parameters['id']!))
  const engine: StarterEngine = createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...reads, [about]: (context: typeof engine.context, parameters: Record<string, string>) => {
    if (down.now && JSON.stringify(parameters).includes(id)) throw new Error('down')
    return read(context, parameters)
  } } } } as unknown as typeof starter, { latency: 0 })
  return engine
}

test('a next customer who does not come leaves nobody else there: no name, no number and no field for a note', async () => {
  const down = { now: true }
  const view = await open('/customers/cus-006', {}, refusing('cus-007', down))
  const { name, phone } = view.customer('cus-006')!
  expect(view.title()).toBe(name)
  await view.router.push('/customers/cus-007')
  await until(() => view.button('Retry'))
  expect([view.title(), view.root.textContent!.includes(name), view.root.textContent!.includes(phone), view.root.querySelector('textarea[name="text"]'), view.root.querySelector('.ui-page-header [data-variant="primary"]')]).toEqual(['Customer', false, false, null, null])
  await press(view.button('Retry'))
  expect(view.root.textContent).not.toContain(name)
  down.now = false
  await until(() => view.button('Retry'))
  await press(view.button('Retry'))
  await until(() => view.title() === view.customer('cus-007')!.name)
  expect(view.root.querySelector('textarea[name="text"]')).not.toBeNull()
})

test('figures, notes or a sum that do not come are never those of the customer before', async () => {
  for (const about of ['customerFigures', 'customerHistory', 'ordersSum'] as const) {
    const view = await open('/customers/cus-006', {}, refusing('cus-007', { now: true }, about))
    const part = () => view.root.querySelector({ customerFigures: '.figures', customerHistory: '.ui-activity', ordersSum: '.orders' }[about])!
    const before = { customerFigures: () => part().querySelector('.ui-figure__value')!.textContent!, customerHistory: () => part().querySelector('time')!.dateTime, ordersSum: () => part().querySelector('tfoot')!.textContent! }[about]()
    await view.router.push('/customers/cus-007')
    await until(() => view.title() === view.customer('cus-007')!.name && view.button('Retry', view.root))
    expect([about, part().outerHTML.includes(before)]).toEqual([about, false])
  }
})

/** What a read of `about` brings about this customer waits until `go`. */
function holding(view: Awaited<ReturnType<typeof open>>, id: string, about: readonly string[]): { go: () => void } {
  const { connection } = view
  const subscribe = connection.subscribe.bind(connection)
  const waiting: (() => void)[] = []
  let held = true
  connection.subscribe = ((target, parameters, handlers) => subscribe(target, parameters, about.includes(target.target) && JSON.stringify(parameters).includes(id)
    ? { ...handlers, next: (state) => void (held ? waiting.push(() => handlers.next?.(state)) : handlers.next?.(state)) }
    : handlers)) as typeof subscribe
  return { go: () => { held = false; for (const each of waiting.splice(0)) each() } }
}

test('whichever comes first, the name or what stands beside it: nothing of one customer is under the name of another', async () => {
  // cus-085 has ordered nothing, cus-006 has.
  for (const [from, to] of [['cus-006', 'cus-007'], ['cus-085', 'cus-006']] as const) {
    const parts = ['customerFigures', 'customerHistory', 'orders', 'ordersSum']
    const read = (view: Awaited<ReturnType<typeof open>>) => ['.figures', '.orders', '.ui-activity'].map((part) => view.root.querySelector(part)?.textContent ?? '')
    const own = read(await open(`/customers/${to}`))
    // The name comes last: until then all of the one before stays.
    const late = await open(`/customers/${from}`)
    const before = read(late)
    const name = holding(late, to, ['customers.item'])
    await late.router.push(`/customers/${to}`)
    await settle(12)
    expect([late.title(), read(late)]).toEqual([late.customer(from)!.name, before])
    // Nor can the one before be deleted under the address of the next.
    await press(late.root.querySelector('.ui-menu [data-action="deleteCustomer"]'))
    expect(late.dialog()).toBeUndefined()
    name.go()
    await settle(12)
    expect([late.title(), read(late)]).toEqual([late.customer(to)!.name, own])
    // The name comes first: nothing stands under it that is not theirs.
    const early = await open(`/customers/${from}`)
    const rest = holding(early, to, parts)
    await early.router.push(`/customers/${to}`)
    await settle(12)
    expect(early.title()).toBe(early.customer(to)!.name)
    expect(read(early).join()).not.toMatch(/€|SO-|No orders yet|wrote/)
    rest.go()
    await settle(12)
    expect(read(early)).toEqual(own)
  }
})

test('without their sum the orders on the page are not all of them: the way to all is there, and another try', async () => {
  const down = { now: true }
  const view = await open('/customers/cus-006', {}, refusing('cus-006', down, 'ordersSum'))
  await until(() => view.button('Retry'))
  const orders = view.root.querySelector('.orders')!
  expect([orders.querySelectorAll('tbody tr').length, orders.querySelector('tfoot a'), view.button('All orders')!.getAttribute('href')]).toEqual([5, null, '/orders?customerId=cus-006'])
  down.now = false
  await press(view.button('Retry', orders))
  await until(() => orders.querySelector('tfoot a'))
  expect([view.button('All orders'), orders.querySelector('tfoot a')!.textContent]).toEqual([undefined, expect.stringMatching(/^All \d+ orders$/)])
})

test('whoever is on hold keeps a reason: the form does not save an empty one', async () => {
  const view = await open('/customers/cus-006')
  await view.connection.call(calls.updateCustomer, { id: 'cus-006' }, { status: 'onHold', reason: 'Disputes an invoice.' })
  await until(() => view.root.textContent!.includes('Disputes an invoice.'))
  await press(view.button('Edit'))
  await type(view.field('reason'), '')
  view.root.querySelector('.details form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await settle(6)
  expect([view.field('reason') !== null, view.customer('cus-006')!.reason]).toEqual([true, 'Disputes an invoice.'])
  await expect(view.connection.call(calls.updateCustomer, { id: 'cus-006' }, { reason: ' ' })).rejects.toThrow()
})

test('while the next customer is on the way, a note belongs to the one whose name still stands there', async () => {
  const slow = createFakeEngine(starter, { latency: 250 })
  const view = await open('/customers/cus-006', {}, slow)
  await until(() => view.title() === view.customer('cus-006')!.name)
  const name = view.title()
  void view.router.push('/customers/cus-007')
  await until(() => view.router.currentRoute.value.path === '/customers/cus-007')
  expect(view.title()).toBe(name)
  await type(view.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]'), 'Is for the first one.')
  view.root.querySelector('form.note')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => slow.store.tables.customerNotes.at(-1)?.text === 'Is for the first one.')
  expect(slow.store.tables.customerNotes.at(-1)!.customerId).toBe('cus-006')
  await until(() => toasts.length > 0 && view.title() !== name)
  expect(view.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!.value).toBe('')
})

test('the form comes with what is there, never empty: nothing that was typed is written over', async () => {
  // Long enough for a loaded machine to look before the answer is there.
  const view = await open('/customers/cus-006?edit=1', {}, createFakeEngine(starter, { latency: 500 }))
  await until(() => view.root.querySelector('.details dl[aria-busy="true"]'))
  expect([view.field('name'), view.root.querySelector('.details form')]).toEqual([null, null])
  await until(() => view.field('name'))
  await settle(2)
  expect([view.field('name')!.value, document.activeElement]).toEqual([view.customer('cus-006')!.name, view.field('name')])
})

test('a delete says nothing of the orders as long as nobody knows how many there are', async () => {
  const broken = createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...starter.handlers.reads, ordersSum: () => { throw new Error('down') } } } }, { latency: 0 })
  const view = await open('/customers/cus-006', {}, broken)
  await press(view.root.querySelector('.ui-menu [data-action="deleteCustomer"]'))
  expect(view.dialog()!.textContent).toContain('All their orders and the history go with them.')
})

test('a new order begins with what was ordered last, and makes a draft', async () => {
  const view = await open('/customers/cus-006')
  const own = () => view.engine.store.tables.orders.filter((order) => order.customerId === 'cus-006').sort((one, other) => (one.createdAt < other.createdAt ? 1 : -1))
  const [last] = own()
  await press(view.button('New order'))
  const amounts = () => Object.fromEntries([...view.dialog()!.querySelectorAll<HTMLInputElement>('li input')].filter((input) => input.value !== '').map((input) => [input.name, Number(input.value)]))
  expect(amounts()).toEqual(Object.fromEntries(last!.lines.map(({ article, quantity }) => [article, quantity])))
  // They stand first: nothing has to be looked for between articles nobody ordered.
  expect([...view.dialog()!.querySelectorAll<HTMLInputElement>('li input')].findIndex((input) => input.value === '')).toBe(last!.lines.length)
  const count = own().length
  view.dialog()!.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => own().length > count)
  expect(own()[0]).toMatchObject({ status: 'draft', lines: last!.lines })
})

test('the details turn into their form in place: only what was changed is sent, and what a colleague changed meanwhile is asked about', async () => {
  const view = await open('/customers/cus-006?edit=1')
  expect([view.router.currentRoute.value.fullPath, (document.activeElement as HTMLInputElement).name]).toEqual(['/customers/cus-006', 'name'])
  await type(view.field('city'), 'Bremen')
  await view.connection.call(calls.updateCustomer, { id: 'cus-006' }, { city: 'Kiel', contact: 'Mina Albers' })
  await settle(6)
  // What nobody touched here takes the new value.
  expect([view.field('contact')!.value, view.field('city')!.value]).toEqual(['Mina Albers', 'Bremen'])
  expect(view.root.querySelector('.details')!.textContent).toContain('Ada Winterfeld changed this to Kiel')
  await press(view.button('Keep mine'))
  view.root.querySelector('.details form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => view.field('city') === null)
  expect(view.customer('cus-006')).toMatchObject({ city: 'Bremen', contact: 'Mina Albers' })
  expect(document.activeElement?.textContent?.trim()).toBe('Edit')
})

test('the facts stay until the form has something to show, and the main button of the page until then', async () => {
  const view = await open('/customers/cus-006', {}, createFakeEngine(starter, { latency: 200 }))
  await until(() => view.button('Edit'))
  const facts = () => view.root.querySelector<HTMLElement>('.details dl')!.style.display !== 'none'
  const edit = view.button('Edit')!
  edit.click()
  await settle(1)
  expect([facts(), view.field('name'), edit.getAttribute('aria-disabled'), view.primary()]).toEqual([true, null, 'true', 'New order'])
  await until(() => view.field('name'))
  expect([facts(), view.button('Edit'), view.root.querySelector('.ui-page-header [data-variant="primary"]')]).toEqual([false, undefined, null])
})

test('a note where there was none is tinted when the form has gone, and its card is in sight', async () => {
  const view = await open('/customers/cus-006?edit=1')
  const seen: string[] = []
  view.root.querySelector<HTMLElement>('.details .ui-card')!.scrollIntoView = () => void seen.push('details')
  await type(view.field('note'), 'Ring twice')
  view.root.querySelector('.details form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => view.field('note') === null)
  await settle(4)
  expect([...view.root.querySelectorAll('.details .ui-changed')].map((each) => each.textContent!.trim())).toEqual(['Ring twice'])
  expect(seen).toEqual(['details'])
})

test('before the customer is there the head keeps the place of the buttons, and a press does nothing', async () => {
  const view = await open('/customers/cus-006', {}, createFakeEngine(starter, { latency: 300 }))
  const main = () => view.root.querySelector<HTMLButtonElement>('.ui-page-header .ui-page-actions__primary button')!
  expect([view.root.querySelector('.ui-page-header')!.getAttribute('aria-busy'), main().textContent!.trim(), main().disabled]).toEqual(['true', 'New order', true])
  await until(() => !main().disabled)
  expect(main().textContent!.trim()).toBe('New order')
})

test('to the next customer of the list: its name, its figures, and no form that was open for the one before', async () => {
  const all = (await open('/customers')).engine.store.tables.customers
  keepWay('customers', { address: '/customers?tab=active', ids: ['cus-006', 'cus-007'], before: 0, total: 2, size: 25, query: {} })
  const view = await open('/customers/cus-006')
  await press(view.button('Edit'))
  key(document.body, 'j')
  await settle(10)
  expect([view.title(), view.router.currentRoute.value.path, view.field('name')]).toEqual([all.find(({ id }) => id === 'cus-007')!.name, '/customers/cus-007', null])
  const { waiting } = await view.connection.query(live.customerFigures, { id: 'cus-007' })
  expect(view.root.querySelector('.ui-figure')!.textContent).toContain(waiting.toLocaleString('en', { minimumFractionDigits: Number.isInteger(waiting) ? 0 : 2 }))
  expect(view.root.querySelector('.ui-page-header a')!.getAttribute('href')).toContain('/customers?tab=active')
})

test('nobody who has not ordered yet is led by two zeros; the first order that is confirmed brings the figures', async () => {
  const view = await open('/customers/cus-085')
  expect(view.engine.store.tables.orders.some((order) => order.customerId === 'cus-085')).toBe(false)
  expect([view.root.querySelector('.figures'), view.root.textContent!.includes('No orders yet')]).toEqual([null, true])
  const draft = await view.connection.call(calls.createOrder, {}, { customerId: 'cus-085', lines: [{ article: view.engine.store.tables.orders[0]!.lines[0]!.article, quantity: 2 }] })
  await view.connection.call(calls.confirmOrder, { id: draft.id }, undefined)
  await until(() => view.root.querySelector('.figures'))
  expect(view.root.querySelector('.figures')).not.toBeNull()
})

test('what is owed leads to the one order it is about, and to all that wait where there are several', async () => {
  const view = await open('/customers/cus-009')
  const owing = () => view.root.querySelector<HTMLAnchorElement>('.figures a')
  const waiting = view.engine.store.tables.orders.filter((order) => order.customerId === 'cus-009' && order.status === 'open')
  expect(waiting).toHaveLength(1)
  expect([owing()!.textContent, owing()!.getAttribute('href'), owing()!.closest('p')!.dataset['tone']]).toEqual([expect.stringMatching(/^One order, \d+ days late$/), `/orders/${waiting[0]!.id}`, 'danger'])
  const draft = await view.connection.call(calls.createOrder, {}, { customerId: 'cus-009', lines: [{ article: waiting[0]!.lines[0]!.article, quantity: 2 }] })
  await view.connection.call(calls.confirmOrder, { id: draft.id }, undefined)
  await until(() => owing()!.getAttribute('href') === '/orders?customerId=cus-009&tab=open')
  expect([owing()!.textContent, owing()!.getAttribute('href')]).toEqual([expect.stringMatching(/^2 orders, the oldest \d+ days late$/), '/orders?customerId=cus-009&tab=open'])
  await view.connection.call(calls.payOrders, {}, { ids: [waiting[0]!.id, draft.id] })
  await until(() => owing() === null)
  expect([owing(), view.root.querySelector('.figures')!.textContent]).toEqual([null, expect.stringContaining('Nothing is due')])
})

test('the number to call: a link that calls, said where nobody has asked for it, and a field of the form', async () => {
  const view = await open('/customers/cus-009')
  const call = () => view.root.querySelector<HTMLAnchorElement>('.details a[href^="tel:"]')
  const { phone } = view.customer('cus-009')!
  expect([call()!.textContent!.trim(), call()!.getAttribute('href')]).toEqual([phone, `tel:${phone.replaceAll(' ', '')}`])
  // It comes before the orders: on a phone it is on the first screen.
  expect(call()!.compareDocumentPosition(view.root.querySelector('.orders')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  await press(view.button('Edit'))
  await type(view.field('phone'), '')
  view.root.querySelector('.details form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => view.field('phone') === null)
  expect([view.customer('cus-009')!.phone, call(), view.root.querySelector('.details')!.textContent]).toEqual(['', null, expect.stringContaining('No number yet')])
})

test('a note goes to the top of the activity', async () => {
  const view = await open('/customers/cus-006')
  await type(view.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]'), 'Called back.')
  view.root.querySelector('form.note')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await until(() => toasts.length > 0)
  await settle(4)
  expect(view.root.querySelector('.ui-activity')!.textContent).toMatch(/^Today\s*(AW\s*)?Ada Winterfeld\s*wrote/)
  expect(view.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!.value).toBe('')
})

test('what is written on while a note goes out is the next one, and stays', async () => {
  const view = await open('/customers/cus-006')
  const field = () => view.root.querySelector<HTMLTextAreaElement>('textarea[name="text"]')!
  await type(field(), 'Called back.')
  view.root.querySelector('form.note')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  field().value = 'Called back. Again on Monday.'
  field().dispatchEvent(new Event('input', { bubbles: true }))
  await until(() => toasts.length > 0)
  await settle(4)
  expect(view.root.querySelector('.ui-activity')!.textContent).toContain('Called back.')
  expect(field().value).toBe('Called back. Again on Monday.')
})

test('a delete with something unsaved goes to the list and never asks to leave', async () => {
  const view = await open('/customers/cus-006?edit=1')
  await type(view.field('name'), 'Edited, not saved')
  await press(view.root.querySelector('.ui-menu [data-action="deleteCustomer"]'))
  expect(view.dialog()!.textContent).toContain('Nobody can bring them back.')
  await press(view.dialog()!.querySelector('[data-action="deleteCustomer"]'))
  await until(() => view.router.currentRoute.value.path === '/customers')
  expect([view.router.currentRoute.value.path, view.customer('cus-006'), view.dialog()?.textContent ?? '']).toEqual(['/customers', undefined, ''])
})

test('nobody with this address: it says so and leads back', async () => {
  const view = await open('/customers/nobody')
  expect(view.root.querySelector('.ui-empty-state')!.textContent).toContain('This customer does not exist')
  expect(view.root.querySelector('.ui-page-header [data-variant="primary"]')).toBeNull()
})

test('with `pictures` the photograph of a place is a field of the form: chosen, sent with Save, taken away again', async () => {
  const view = await open('/customers/cus-002?edit=1', { pictures: true })
  await until(() => view.field('name'))
  const picture = () => view.root.querySelector<HTMLImageElement>('.details > img')?.getAttribute('src') ?? null
  const save = () => view.root.querySelector('.details form')!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  const field = view.root.querySelector<HTMLInputElement>('input[name="picture"]')!
  const choose = async (type: string): Promise<void> => {
    Object.defineProperty(field, 'files', { configurable: true, value: [new File(['x'], 'shop', { type })] })
    field.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(6)
  }
  const before = picture()
  await choose('application/pdf')
  expect(view.root.querySelector('.details form')!.textContent).toContain('This has to be a JPG or PNG')
  await choose('image/jpeg')
  // Nothing is changed before Save, like in the other fields.
  expect(view.customer('cus-002')!.picture).toBe(before)
  save()
  await until(() => picture() !== before)
  expect([picture(), view.root.querySelector('.details form')]).toEqual([view.customer('cus-002')!.picture, null])
  await press(view.button('Edit'))
  await until(() => view.field('name'))
  await press(view.button('Remove'))
  save()
  await until(() => picture() === null)
  expect(view.customer('cus-002')!.picture).toBeNull()
})

test('with `pictures` the place stands over the details; none is asked for, and one that does not come leaves no hole', async () => {
  const view = await open('/customers/cus-002', { pictures: true })
  const picture = () => view.root.querySelector<HTMLImageElement>('.details > img')
  expect(picture()!.getAttribute('src')).toBe(view.customer('cus-002')!.picture)
  picture()!.dispatchEvent(new Event('error'))
  await settle(2)
  expect(picture()).toBeNull()
  // The next one has a picture of its own, and that one gets its chance.
  await view.router.push('/customers/cus-003')
  await settle(10)
  expect(picture()!.getAttribute('src')).toBe(view.customer('cus-003')!.picture)

  expect((await open('/customers/cus-002')).root.querySelector('.details > img')).toBeNull()
})
