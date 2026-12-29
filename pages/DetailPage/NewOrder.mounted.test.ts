// NewOrder mounted (D69): what this customer had last is filled in, and never what the one before had; what was
// typed stays; and what could not be read is said, with another try, before anything can be sent.
import { expect, test } from 'bun:test'
import { defineComponent, h, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { createFakeEngine } from '../../demo/src/fake/engine'
import type { Order } from '../../demo/src/fake/api'
import { starter } from '../../demo/src/fake/starter'
import { mount, settle, until, type StarterEngine } from '../../scripts/test/mount'
import { messages } from './messages'
import { toasts } from '../../ui/Toast/toast'
import NewOrder from './NewOrder.vue'

interface Given { customer: { id: string; name: string } | undefined; open: boolean; left?: boolean }
async function show(id: string | undefined, engine: StarterEngine = createFakeEngine(starter, { latency: 0 })) {
  const nameOf = (one: string) => engine.store.tables.customers.find((customer) => customer.id === one)!.name
  const of = (one: string | undefined) => (one === undefined ? undefined : { id: one, name: nameOf(one) })
  const given = reactive<Given>({ customer: of(id), open: true })
  mount(defineComponent({
    setup() {
      useI18n({ useScope: 'global', messages })
      return () => given.left ? null : h(NewOrder, { customer: given.customer, modelValue: given.open, 'onUpdate:modelValue': (now: boolean) => { given.open = now } })
    },
  }), undefined, undefined, engine)
  await settle(10)
  const sheet = () => document.querySelector<HTMLDialogElement>('dialog[open]')!
  return {
    engine, sheet,
    leave: () => { given.left = true },
    again: async () => { given.open = false; await settle(4); given.open = true; await settle(10) },
    to: async (one: string) => { given.customer = of(one); await settle(10) },
    basket: () => Object.fromEntries([...sheet().querySelectorAll<HTMLInputElement>('li input')].filter(({ value }) => value !== '').map(({ name, value }) => [name, Number(value)])),
    submit: () => sheet().querySelector<HTMLButtonElement>('[data-action="createOrder"]')!,
    lastOf: (one: string): Order => engine.context.rows('orders').filter(({ customerId, status }) => customerId === one && status !== 'cancelled').sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0]!,
  }
}
const basketOf = ({ lines }: Order) => Object.fromEntries(lines!.map(({ article, quantity }) => [article, quantity]))
async function type(input: HTMLInputElement, value: string): Promise<void> {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(2)
}

test('another customer brings their own last order: of the one before only what was typed here stays', async () => {
  const view = await show('cus-006')
  const [first, second] = [view.lastOf('cus-006'), view.lastOf('cus-007')]
  expect(view.basket()).toEqual(basketOf(first))
  const free = [...view.sheet().querySelectorAll<HTMLInputElement>('li input')].find(({ name }) => !(name in basketOf(first)) && !(name in basketOf(second)))!
  await type(free, '7')
  await view.to('cus-007')
  expect(view.basket()).toEqual({ ...basketOf(second), [free.name]: 7 })
  expect(view.sheet().textContent).toContain(`Like ${second.number} of`)
  // Somebody new had nothing yet.
  await view.to('cus-085')
  expect(view.basket()).toEqual({ [free.name]: 7 })
})

test('a cancelled order is no model for the next one', async () => {
  const engine = createFakeEngine(starter, { latency: 0 })
  const [newest, before] = engine.store.tables.orders.filter(({ customerId }) => customerId === 'cus-006').sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  engine.store.update('orders', newest!.id, { status: 'cancelled' })
  const view = await show('cus-006', engine)
  expect(view.basket()).toEqual(basketOf(before as unknown as Order))
})

test('without the price list there is no order to send, and another try brings it', async () => {
  let down = true
  const articles = starter.handlers.reads['articles']!
  const reads = { ...starter.handlers.reads, articles: ((context, parameters) => { if (down) throw new Error('down'); return articles(context, parameters) }) as typeof articles }
  const view = await show('cus-006', createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads } }, { latency: 0 }))
  expect([view.submit().disabled, view.sheet().querySelector('output'), view.sheet().querySelector('[role="alert"]')!.textContent]).toEqual([true, null, expect.stringContaining('Retry')])
  down = false
  ;[...view.sheet().querySelectorAll('button')].find(({ textContent }) => textContent!.trim() === 'Retry')!.click()
  await until(() => !view.submit().disabled)
  expect(view.basket()).toEqual(basketOf(view.lastOf('cus-006')))
})

test('a last order that did not come is no first order: it says so, and the list can be used all the same', async () => {
  const view = await show('cus-006', createFakeEngine({ ...starter, tables: { ...starter.tables, orders: { ...starter.tables.orders, show: () => () => { throw new Error('down') } } } } as typeof starter, { latency: 0 }))
  expect(view.sheet().textContent).toContain('Their last order could not be read.')
  expect(view.sheet().textContent).not.toContain('What do they need?')
  expect([view.basket(), view.submit().disabled]).toEqual([{}, false])
})

test('a last order that is read once more changes nothing under the hand, neither when it fails nor when there is a newer one', async () => {
  let down = false
  const item = (context: { shown(table: 'orders', id: string): Order }, { id }: { id: string }): Order => { if (down) throw new Error('down'); return context.shown('orders', id) }
  const view = await show('cus-006', createFakeEngine({ ...starter, handlers: { ...starter.handlers, reads: { ...starter.handlers.reads, 'orders.item': item } } } as unknown as typeof starter, { latency: 0 }))
  const basket = basketOf(view.lastOf('cus-006'))
  const [article] = Object.keys(basket)
  down = true
  await view.again()
  expect([view.basket(), view.sheet().textContent!.includes('Whether there is a newer order could not be read.')]).toEqual([basket, true])
  await type(view.sheet().querySelector<HTMLInputElement>(`input[name="${article}"]`)!, '99')
  await settle(10)
  expect(view.basket()).toEqual({ ...basket, [article!]: 99 })
})

async function pickIn(view: Awaited<ReturnType<typeof show>>, name: string): Promise<void> {
  const field = view.sheet().querySelector<HTMLInputElement>('.whose input[role="combobox"]')!
  field.focus()
  field.value = name
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await until(() => [...document.querySelectorAll('[role="option"]')].some(({ textContent }) => textContent!.includes(name)))
  ;[...document.querySelectorAll<HTMLElement>('[role="option"]')].find(({ textContent }) => textContent!.includes(name))!.click()
  await settle(10)
}

test('what was entered for one customer is not taken to the next without a word', async () => {
  const view = await show(undefined)
  const pick = (name: string) => pickIn(view, name)
  const [one, other] = ['cus-006', 'cus-007'].map((id) => view.engine.store.tables.customers.find((customer) => customer.id === id)!)
  await pick(one!.name)
  const [article] = Object.keys(basketOf(view.lastOf('cus-006')))
  await type(view.sheet().querySelector<HTMLInputElement>(`input[name="${article}"]`)!, '99')
  const said = () => /(?:One|\d+) quantit\S+ \S+ from the customer you picked before/.exec(view.sheet().textContent!)?.[0]
  expect(said()).toBeUndefined()
  // Also when the field was empty in between.
  const field = view.sheet().querySelector<HTMLInputElement>('.whose input[role="combobox"]')!
  await type(field, '')
  field.dispatchEvent(new Event('change', { bubbles: true }))
  field.blur()
  await settle(6)
  await pick(other!.name)
  expect([view.basket()[article!], said()]).toEqual([99, 'One quantity is from the customer you picked before'])
  // What this one gets besides stays when the other one's is taken out.
  const besides = [...view.sheet().querySelectorAll<HTMLInputElement>('li input')].map(({ name }) => name).find((each) => each !== article && !(each in basketOf(view.lastOf('cus-007'))))!
  await type(view.sheet().querySelector<HTMLInputElement>(`input[name="${besides}"]`)!, '3')
  ;[...view.sheet().querySelectorAll('button')].find(({ textContent }) => textContent!.trim() === 'Take out')!.click()
  await settle(4)
  expect([view.basket(), said()]).toEqual([{ ...basketOf(view.lastOf('cus-007')), [besides]: 3 }, undefined])
})

test('an article one customer does not get is there again for the next one', async () => {
  const view = await show(undefined)
  const [one, other] = ['cus-007', 'cus-006'].map((id) => view.engine.store.tables.customers.find((customer) => customer.id === id)!)
  await pickIn(view, one!.name)
  const [article] = Object.keys(basketOf(view.lastOf('cus-006')))
  await type(view.sheet().querySelector<HTMLInputElement>(`input[name="${article}"]`)!, '0')
  await pickIn(view, other!.name)
  expect(view.basket()).toEqual(basketOf(view.lastOf('cus-006')))
})

test('an order that is refused after somebody has left the page says so in a toast', async () => {
  const view = await show('cus-006', createFakeEngine({ ...starter, handlers: { ...starter.handlers, calls: { ...starter.handlers.calls, createOrder: { ...starter.handlers.calls.createOrder, run: () => { throw new Error('down') } } } } } as typeof starter, { latency: 30 }))
  await until(() => !view.submit().disabled)
  view.submit().click()
  await settle(2)
  view.leave()
  await until(() => toasts.length > 0)
  expect(toasts.map(({ message }) => message)).toEqual(['The new order was not created.'])
  toasts.splice(0)
})
