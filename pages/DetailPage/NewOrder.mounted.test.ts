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
import NewOrder from './NewOrder.vue'

interface Given { customer: { id: string; name: string } | undefined; open: boolean }
async function show(id: string | undefined, engine: StarterEngine = createFakeEngine(starter, { latency: 0 })) {
  const nameOf = (one: string) => engine.store.tables.customers.find((customer) => customer.id === one)!.name
  const of = (one: string | undefined) => (one === undefined ? undefined : { id: one, name: nameOf(one) })
  const given = reactive<Given>({ customer: of(id), open: true })
  mount(defineComponent({
    setup() {
      useI18n({ useScope: 'global', messages })
      return () => h(NewOrder, { customer: given.customer, modelValue: given.open, 'onUpdate:modelValue': (now: boolean) => { given.open = now } })
    },
  }), undefined, undefined, engine)
  await settle(10)
  const sheet = () => document.querySelector<HTMLDialogElement>('dialog[open]')!
  return {
    engine, sheet,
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
  expect(view.sheet().textContent).toContain('What they ordered last did not come.')
  expect(view.sheet().textContent).not.toContain('What do they need?')
  expect([view.basket(), view.submit().disabled]).toEqual([{}, false])
})
