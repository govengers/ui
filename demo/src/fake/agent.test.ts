import { describe, expect, test } from 'bun:test'
import { about, planOf, replyTo, seedExchange, startFakeAgent, storedWrites } from './agent'
import { createFakeEngine } from './engine'
import { starter } from './starter'

describe('fake agent', () => {
  test('create a customer: fill the search with the name, open the form', () => {
    const reply = replyTo('Create a customer called "Bar Lumen".')
    expect(reply.plan?.steps.map(step => step.kind)).toEqual(['navigate', 'fill', 'click'])
    expect(reply.plan?.steps[1]).toMatchObject({ target: { field: 'search' }, value: 'Bar Lumen' })
    expect(replyTo('new customer').plan?.goal).toBe('Open the form for Kiosk am Nordpark')
  })

  test('filter and theme questions get guide plans, anything else the three skills', () => {
    expect(replyTo('Where is the filter?').plan?.steps.filter(step => step.kind === 'spotlight')).toHaveLength(2)
    expect(replyTo('how do I filter').plan).toBeDefined()
    expect(replyTo('dark mode please').plan?.steps[0]).toMatchObject({ kind: 'fill', value: 'dark' })
    expect(replyTo('change the theme').plan).toBeDefined()
    expect(replyTo('hello').plan).toBeUndefined()
  })

  test('works through its steps in one streaming message; a stop leaves nothing running', async () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const ask = (id: string) => store.insert('conversation', { id, role: 'user', text: 'Who is on hold?', createdAt: new Date().toISOString() })
    const newest = () => store.tables.conversation.at(-1)
    let stop = startFakeAgent(store, { delay: 1, interval: 1 })
    ask('u1')
    const over = async () => { while (newest()?.streaming !== false) await new Promise(resolve => setTimeout(resolve, 1)) }
    await over()
    expect(newest()).toMatchObject({ role: 'agent', streaming: false })
    expect(newest()?.steps?.map(step => step.status)).toEqual(['done', 'failed', 'done'])
    const held = store.tables.customers.filter(customer => customer.status === 'onHold')
    expect(newest()?.text).toContain(`**${held[0]!.name}**`)
    expect(newest()?.text).toContain(`**${held.length} customers** are on hold`)
    expect(newest()?.steps?.[0]?.detail).toBe(`${held.length} found`)
    expect(stop()).toBe(false)

    stop = startFakeAgent(store, { delay: 15, interval: 1 })
    ask('u2')
    while (newest()?.role === 'user') await new Promise(resolve => setTimeout(resolve, 1))
    expect(newest()).toMatchObject({ text: '', streaming: true })
    expect(stop()).toBe(true)
    expect(newest()).toMatchObject({ text: 'Stopped.', streaming: false })
    expect(newest()?.steps?.at(-1)?.status).toBe('declined')
  })

  test('answers new user messages only, with the plan by message id', async () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    seedExchange(store)
    seedExchange(store)
    const before = store.tables.conversation.length
    const stop = startFakeAgent(store, { delay: 1, interval: 1 })
    store.insert('conversation', { id: 'u1', role: 'user', text: 'new customer Bar Lumen', createdAt: new Date().toISOString() })
    while (store.tables.conversation.at(-1)?.streaming !== false) await new Promise(resolve => setTimeout(resolve, 1))
    stop()
    const added = store.tables.conversation.slice(before)
    expect(added.map(message => message.role)).toEqual(['user', 'agent'])
    expect(planOf(added[1]!)?.goal).toBe('Open the form for Bar Lumen')
    expect(planOf(store.tables.conversation.find(message => message.id === 'demo-agent-1')!)?.goal).toBe('Open the form for Kiosk am Nordpark')
  })

  test('one that is a customer already is not offered once more', () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const { name } = store.tables.customers[0]!
    expect(replyTo(`create a customer ${name}`, store.tables)).toMatchObject({ text: expect.stringContaining(`**${name}** is a customer already`) as string })
    expect(replyTo(`create a customer ${name}`, store.tables).plan).toBeUndefined()
  })

  test('a customer that would be deleted says what goes along with it', async () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const customer = store.tables.customers.find(({ id }) => store.tables.orders.some(({ customerId }) => customerId === id))!
    const orders = store.tables.orders.filter(({ customerId }) => customerId === customer.id).length
    const stop = startFakeAgent(store, { delay: 1, interval: 1 })
    store.insert('conversation', { id: 'u1', role: 'user', text: `Delete customer ${customer.name}`, createdAt: new Date().toISOString() })
    while (store.tables.conversation.at(-1)?.streaming !== false) await new Promise(resolve => setTimeout(resolve, 1))
    stop()
    expect(store.tables.conversation.at(-1)?.approval?.writes[0]?.details?.at(-1)?.value).toStartWith(`${orders} order`)
  })

  test('an answer that broke off goes through when its question is answered again', async () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const newest = () => store.tables.conversation.at(-1)
    const over = async () => { while (newest()?.streaming !== false) await new Promise(resolve => setTimeout(resolve, 1)) }
    startFakeAgent(store, { delay: 1, interval: 1 })
    store.insert('conversation', { id: 'u1', role: 'user', text: 'Compare the last 30 days with the 30 before', createdAt: new Date().toISOString() })
    await over()
    expect(newest()?.error).toBe('The model did not answer in time.')
    store.remove('conversation', newest()!.id)
    const stop = startFakeAgent(store, { delay: 1, interval: 1, again: 'u1' })
    await over()
    stop()
    expect(newest()?.error).toBeUndefined()
    expect(newest()?.text).toMatch(/^\*\*\d+ orders\*\* came in the last 30 days, together €/)
  })
  test('a customer who got another order since is not deleted with a yes for the ones before', async () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const order = store.tables.orders[0]!
    const customer = store.tables.customers.find(({ id }) => id === order.customerId)!
    const stop = startFakeAgent(store, { delay: 1, interval: 1 })
    store.insert('conversation', { id: 'u1', role: 'user', text: `Delete customer ${customer.name}`, createdAt: new Date().toISOString() })
    while (store.tables.conversation.at(-1)?.streaming !== false) await new Promise(resolve => setTimeout(resolve, 1))
    stop()
    const [write] = storedWrites.get(store.tables.conversation.at(-1)!.id)!
    expect(write!.changed?.()).toBeUndefined()
    store.insert('orders', { ...order, id: 'order-new' })
    expect(write!.changed?.()).toContain('Nothing was deleted')
  })

  test('a record that went along is what the answer is about', async () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const customer = store.tables.customers[0]!
    about.set('u1', [customer.id])
    const stop = startFakeAgent(store, { delay: 1, interval: 1 })
    store.insert('conversation', { id: 'u1', role: 'user', text: 'What is still open?', createdAt: new Date().toISOString() })
    while (store.tables.conversation.at(-1)?.streaming !== false) await new Promise(resolve => setTimeout(resolve, 1))
    stop()
    about.delete('u1')
    expect(store.tables.conversation.at(-1)?.text).toStartWith(`**${customer.name}** in ${customer.city} has `)
  })

  test('what was only a draft or was cancelled does not count as an order that came in', () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const all = replyTo('Compare the last 30 days with the 30 before', store.tables).text
    const real = store.tables.orders.filter(({ status }) => status !== 'draft' && status !== 'cancelled')
    expect(real.length).toBeLessThan(store.tables.orders.length)
    expect(replyTo('Compare the last 30 days with the 30 before', { ...store.tables, orders: real }).text).toBe(all)
  })

  test('stopped in the middle of the text, the message says so', async () => {
    const { store } = createFakeEngine(starter, { latency: 0 })
    const newest = () => store.tables.conversation.at(-1)
    const stop = startFakeAgent(store, { delay: 20, interval: 1 })
    store.insert('conversation', { id: 'u1', role: 'user', text: 'Which orders are overdue?', createdAt: new Date().toISOString() })
    while (newest()?.role === 'user' || !newest()?.text) await new Promise(resolve => setTimeout(resolve, 1))
    expect(stop()).toBe(true)
    expect(newest()).toMatchObject({ stopped: true, streaming: false })
  })
})
