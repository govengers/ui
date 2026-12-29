// The starter world (makeover direction, part 9): a coffee roastery that sells to cafés and hotels.
// The demos of the pieces, the mounted tests and the starter application all run on it. Revenue,
// totals, names behind ids and "late" are computed when a row is read, from the orders as they are
// at that moment, so no two places can say different numbers.

import { format, startOfMonth, subMonths } from 'date-fns'
import { fold } from '../../../ui/listbox'
import { uuidv7 } from '../api/runtime'
import { storedWrites } from './agent'
import { reads as apiReads, calls as apiCalls, downloads as apiDownloads, uploads as apiUploads } from './api'
import type { ApiKey, Customer, CustomerNoteRow, CustomerRow, FileItem, Job, Message, Order, OrderRow, OrdersMonthSoFar, OrderStatus, OrdersWaiting, PriceListItem, Settings, Shown, Tables, Task, User } from './data'
import { changesOf, daysPast, figuresOf, historyOf } from './customers'
import { written } from './german'
import { articles, regulars, type Article } from './people'
import { Refusal } from './query'
import { feedbackCalls, feedbackSeverities, feedbackStatuses, feedbackTypes, showFeedback } from './reports'
import { customersSumOf, ordersSumOf, revenueByCustomerOf, revenueYearOf } from './revenue'
import { count, email, finite, flag, listOf, nonEmpty, nullable, oneOf, optional, partial, stringList, text, time } from './rules'
import { salesOf } from './sales'
import { addressOf, orderLine, paymentDays, seedTables } from './seed'
import { lastDayOf, needsOf } from './watch'
import { worldOf, type Context as ContextOf } from './world'

type Context = ContextOf<Tables, Shown>

const { call, read, upload, define } = worldOf<Tables, Shown>()

const customerStatuses = ['active', 'onHold', 'churned'] as const
const orderStatuses = ['draft', 'open', 'paid', 'shipped', 'cancelled'] as const
const taskStatuses = ['backlog', 'todo', 'doing', 'review', 'done'] as const
const jobStatuses = ['queued', 'running', 'succeeded', 'failed', 'cancelled'] as const
const day = 86_400_000

// Money is added in cents: a hundred amounts as floats end a cent off.
const cents = (value: number): number => Math.round(value * 100)
const totalOf = (order: Pick<OrderRow, 'lines'>): number => order.lines.reduce((sum, line) => sum + line.quantity * cents(line.price), 0) / 100
/** VAT is worked out per rate on the sum of its lines, as on an invoice. */
const vatOf = (order: Pick<OrderRow, 'lines'>): number => [7, 19].reduce((sum, rate) => sum + Math.round(cents(totalOf({ lines: order.lines.filter((line) => line.vat === rate) })) * rate / 100), 0) / 100
/** What counts as revenue: the money has come in. */
const earned = (status: OrderStatus): boolean => status === 'paid' || status === 'shipped'

function showCustomer(context: Context): (row: CustomerRow) => Customer {
  const none = { cents: 0, waiting: 0, overdue: 0, due: null, last: null }
  const sums = new Map<string, { cents: number; waiting: number; overdue: number; due: string | null; last: string | null }>()
  const now = context.now()
  for (const order of context.tables.orders) {
    const sum = sums.get(order.customerId) ?? { ...none }
    if (earned(order.status)) sum.cents += cents(totalOf(order))
    if (order.status === 'open') sum.waiting += cents(totalOf(order))
    if (order.status === 'open' && order.dueAt !== null && order.dueAt < now) {
      sum.overdue += cents(totalOf(order))
      if (sum.due === null || order.dueAt < sum.due) sum.due = order.dueAt
    }
    if (order.status !== 'draft' && order.status !== 'cancelled' && (sum.last === null || order.createdAt > sum.last)) sum.last = order.createdAt
    sums.set(order.customerId, sum)
  }
  const names = new Map(context.tables.users.map(({ id, name }) => [id, name]))
  const changed = new Map(context.tables.customerNotes.filter(({ kind }) => kind === 'changed').map(({ customerId, by }) => [customerId, names.get(by) ?? null]))
  return (row) => {
    const { cents: revenue, waiting, overdue, due, last } = sums.get(row.id) ?? none
    return { ...row, changedBy: changed.get(row.id) ?? null, revenue: revenue / 100, waiting: waiting / 100, overdue: overdue / 100, late: due !== null, lateDays: due === null ? 0 : daysPast(due, Date.parse(now)), lastOrderAt: last, activeAt: last ?? row.createdAt, plain: fold(`${row.name}\n${row.contact}\n${row.city}`) }
  }
}

function showOrder(context: Context): (row: OrderRow) => Order {
  const customers = new Map(context.tables.customers.map((customer) => [customer.id, customer]))
  const now = context.now()
  return (row) => {
    const { name = '', picture = null, status, street = '', postalCode = '', city = '', country = '' } = customers.get(row.customerId) ?? {}
    return {
      ...row, customerName: name, customerPicture: picture, held: status === 'onHold', goesTo: row.shippedTo ?? { street, postalCode, city, country },
      total: totalOf(row), vat: vatOf(row), currency: 'EUR', late: row.status === 'open' && row.dueAt !== null && row.dueAt < now,
    }
  }
}

/** Orders and earnings per span of time; a span without an order is there with 0. */
function tally(orders: readonly OrderRow[], keys: readonly string[], keyOf: (moment: Date) => string): { key: string; orders: number; revenue: number }[] {
  const spans = new Map(keys.map((key) => [key, { orders: 0, cents: 0 }]))
  for (const order of orders) {
    const span = spans.get(keyOf(new Date(order.createdAt)))
    if (span === undefined) continue
    span.orders += 1
    if (earned(order.status)) span.cents += cents(totalOf(order))
  }
  return [...spans].map(([key, span]) => ({ key, orders: span.orders, revenue: span.cents / 100 }))
}

const customerRules = { name: nonEmpty, email, contact: text, phone: text, street: text, postalCode: text, city: text, country: nonEmpty, status: oneOf(customerStatuses), tags: stringList, note: text, reason: text, owner: nonEmpty, picture: nullable(text) }
const settingsRules = { companyName: nonEmpty, supportEmail: email, timezone: nonEmpty, language: oneOf(['en', 'de']) }
const personRules = { name: nonEmpty, avatar: nullable(text), mailOrders: flag, mailPaid: flag, mailLate: flag, mailWeekly: flag }
const knownArticles = Object.fromEntries((Object.keys(articles) as Article[]).map((key) => [articles[key][0], key]))

function newOrder(context: Context, customer: CustomerRow, lines: OrderRow['lines'], status: 'draft' | 'open' = 'draft'): OrderRow {
  const last = Math.max(10_000, ...context.tables.orders.map((order) => Number(order.number.slice(3)) || 0))
  return {
    id: context.id(), customerId: customer.id, number: `SO-${last + 1}`, status, lines, createdAt: context.now(), confirmedAt: status === 'open' ? context.now() : null,
    dueAt: status === 'open' ? new Date(context.clock.now() + paymentDays * day).toISOString() : null, paidAt: null, shippedAt: null, cancelledAt: null, reason: '', country: customer.country,
  }
}

/** A line in the customer's history, by whoever is signed in. */
function note(context: Context, customerId: string, kind: CustomerNoteRow['kind'], given: Partial<Pick<CustomerNoteRow, 'changes' | 'text'>> = {}): void {
  context.insert('customerNotes', { id: context.id(), customerId, at: context.now(), by: context.user, kind, changes: [], text: '', ...given })
}

/** Moves orders one step on: all of them or, when one is not at that step any more, none. */
function advance(context: Context, ids: readonly string[], from: OrderStatus, patch: (order: OrderRow) => Partial<OrderRow>): { orders: number } {
  for (const id of ids) {
    const order = context.get('orders', id)
    if (order.status !== from) throw new Refusal('conflict')
    context.update('orders', id, patch(order))
  }
  return { orders: ids.length }
}

/** What was asked about a record is answered by what is done to it: nobody waits for that any more. */
function settle(context: Context, route: string): void {
  for (const { id } of context.tables.notifications.filter((notification) => notification.open && notification.route === route)) context.update('notifications', id, { open: false })
}

/** Paid orders leave the house, for where their customer is by now, and nobody has to ask for them any more. */
function shipNow(context: Context, ids: readonly string[]): { orders: number } {
  const shipped = advance(context, ids, 'paid', ({ customerId }) => ({ status: 'shipped', shippedAt: context.now(), shippedTo: addressOf(context.get('customers', customerId)) }))
  for (const id of ids) settle(context, `/orders/${id}`)
  return shipped
}

/** Runs a job in steps: claimed (progress null until reported), then reporting, then a result. */
function runJob(context: Context, id: string): void {
  const running = runnersOf(context)
  running.add(id)
  const patch = (changes: Partial<Job>): void => void context.update('jobs', id, changes)
  const end = (changes: Partial<Job>): void => {
    running.delete(id)
    patch({ ...changes, finishedAt: context.now() })
  }
  context.after(context.latency * 4, function step() {
    const job = context.tables.jobs.find((candidate) => candidate.id === id)
    if (job === undefined || (job.status !== 'queued' && job.status !== 'running')) return void running.delete(id)
    if (job.cancelRequested) return end({ status: 'cancelled', cancelRequested: false })
    if (job.status === 'queued') {
      patch({ status: 'running', attempt: job.attempt + 1, progress: null, progressMessage: '', startedAt: context.now() })
    } else {
      const progress = Math.min(100, (job.progress ?? 0) + 10 + Math.floor(context.random() * 20))
      if (progress === 100) return end({ status: 'succeeded', progress, progressMessage: '', result: { fileId: 'fil-3', rows: 1240 } })
      // What a run cannot mend stops the next one at the same place.
      if (job.errorClass === 'permanent' && progress >= 60) return end({ status: 'failed', progress: 60 })
      patch({ progress, progressMessage: written(`step ${Math.ceil(progress / 10)} of 10`) })
    }
    context.after(context.latency * 4, step)
  })
}
/** The jobs a runner is on, per running world. */
const runners = new WeakMap<Context, Set<string>>()
function runnersOf(context: Context): Set<string> {
  const running = runners.get(context) ?? new Set<string>()
  runners.set(context, running)
  return running
}

/** One thing that happens on a working day: money comes in, a parcel leaves, a regular orders again. */
function tick(context: Context): void {
  const pick = <Item>(items: readonly Item[]): Item | undefined => items[Math.floor(context.random() * items.length)]
  const at = (status: OrderStatus): OrderRow | undefined => pick(context.tables.orders.filter((order) => order.status === status))
  const roll = context.random()
  const open = roll < 0.4 ? at('open') : undefined
  const paid = roll < 0.7 ? pick(context.rows('orders').filter((order) => order.status === 'paid' && !order.held)) : undefined
  if (open !== undefined) return void context.update('orders', open.id, { status: 'paid', paidAt: context.now() })
  if (paid !== undefined) return void shipNow(context, [paid.id])
  const regular = pick(regulars)
  const customer = context.tables.customers.find((candidate) => candidate.name === regular?.name)
  if (regular === undefined || customer === undefined) return
  const lines = regular.basket.map(([article, usual]) => orderLine(article, Math.max(1, Math.round(usual * (0.75 + context.random() * 0.5))), customer.country))
  context.insert('orders', newOrder(context, customer, lines, 'open'))
}

const calls = {
  createCustomer: call({
    body: { ...partial(customerRules), id: optional(nonEmpty), name: nonEmpty, email },
    run(context, _, { id = context.id(), ...body }) {
      if (context.tables.customers.some((customer) => customer.id === id)) throw new Refusal('conflict')
      if (body.owner !== undefined) context.get('users', body.owner)
      const row = context.insert('customers', {
        contact: '', contactPicture: null, phone: '', picture: null, street: '', postalCode: '', city: '', country: 'DE', status: 'active', tags: [], note: '', reason: '', createdAt: context.now(), owner: context.user, ...body, id,
      })
      note(context, id, 'added')
      return showCustomer(context)(row)
    },
  }),
  updateCustomer: call({
    body: partial(customerRules),
    run(context, { id }: { id: string }, body) {
      const before = context.get('customers', id)
      // Whoever is on hold or gone is so for a reason, and everybody reads it.
      if (body.reason !== undefined && body.reason.trim() === '' && (body.status ?? before.status) !== 'active') throw new Refusal('invalid_request', { reason: 'must not be empty' })
      // Another person has another face.
      // The reason belongs to the status it was given for.
      const updated = context.update('customers', id, { ...body as Partial<CustomerRow>, ...(body.status === 'active' && { reason: '' }), ...(body.contact !== undefined && body.contact !== before.contact && { contactPicture: null }) })!
      const changes = changesOf(before, updated)
      // A new status comes with its reason: that is what was said, not one more field that changed.
      const why = changes.some(({ field }) => field === 'status') ? changes.find(({ field }) => field === 'reason') : undefined
      if (changes.length > 0) note(context, id, 'changed', why ? { changes: changes.filter((change) => change !== why), text: why.to } : { changes })
      if (before.status === 'onHold' && updated.status !== before.status) settle(context, `/customers/${id}`)
      return showCustomer(context)(updated)
    },
  }),
  deleteCustomer: call({
    run(context, { id }: { id: string }) {
      if (!context.remove('customers', id)) throw new Refusal('not_found')
      const orders = context.tables.orders.filter((candidate) => candidate.customerId === id)
      for (const order of orders) context.remove('orders', order.id)
      // Nobody is asked about something that is not there any more.
      const gone = new Set([`/customers/${id}`, ...orders.map((order) => `/orders/${order.id}`)])
      for (const each of context.tables.notifications.filter(({ route }) => route !== null && gone.has(route))) context.remove('notifications', each.id)
      for (const each of context.tables.customerNotes.filter((candidate) => candidate.customerId === id)) context.remove('customerNotes', each.id)
    },
  }),
  addCustomerNote: call({
    body: { text: nonEmpty },
    run(context, { id }: { id: string }, { text: said }) {
      context.get('customers', id)
      note(context, id, 'noted', { text: said.trim() })
    },
  }),
  createOrder: call({
    body: { id: optional(nonEmpty), customerId: nonEmpty, lines: listOf({ article: oneOf(Object.keys(knownArticles)), quantity: count }) },
    run(context, _, { id = context.id(), customerId, lines }) {
      const customer = context.tables.customers.find((candidate) => candidate.id === customerId)
      if (customer === undefined) throw new Refusal('invalid_request', { customerId: 'unknown customer' })
      if (context.tables.orders.some((order) => order.id === id)) throw new Refusal('conflict')
      return showOrder(context)(context.insert('orders', { ...newOrder(context, customer, lines.map((line) => orderLine(knownArticles[line.article]!, line.quantity, customer.country))), id }))
    },
  }),
  confirmOrder: call({
    run(context, { id }: { id: string }) {
      advance(context, [id], 'draft', () => ({ status: 'open', confirmedAt: context.now(), dueAt: new Date(context.clock.now() + paymentDays * day).toISOString() }))
      return showOrder(context)(context.get('orders', id))
    },
  }),
  payOrders: call({ body: { ids: stringList }, run: (context, _, { ids }) => advance(context, ids, 'open', () => ({ status: 'paid', paidAt: context.now() })) }),
  shipOrders: call({
    body: { ids: stringList },
    run(context, _, { ids }) {
      const held = context.tables.customers.find((customer) => customer.status === 'onHold' && ids.some((id) => context.get('orders', id).customerId === customer.id))
      if (held) throw new Refusal('conflict', { customerId: held.name }, `${held.name} is on hold: nothing is shipped to them until somebody takes them off hold.`)
      return shipNow(context, ids)
    },
  }),
  cancelOrder: call({
    body: { reason: nonEmpty },
    run(context, { id }: { id: string }, { reason }) {
      const { status } = context.get('orders', id)
      if (status === 'shipped' || status === 'cancelled') throw new Refusal('conflict')
      context.update('orders', id, { status: 'cancelled', cancelledAt: context.now(), reason })
      settle(context, `/orders/${id}`)
      return showOrder(context)(context.get('orders', id))
    },
  }),
  updateSettings: call({ body: partial(settingsRules), run: (context, _, body) => context.update('settings', 'settings', body as Partial<Settings>) as Settings }),
  /** Whoever is signed in, about themselves. */
  updateMe: call({ body: partial(personRules), run: (context, _, body) => context.update('users', context.user, body as Partial<User>) as User }),
  /** Everything but the people and the settings: they are asked for as long as somebody is signed in. */
  deleteWorkspace: call({
    run(context) {
      if (context.get('users', context.user).role !== 'admin') throw new Refusal('forbidden')
      for (const table of ['customers', 'customerNotes', 'orders', 'files', 'tasks', 'jobs', 'notifications', 'conversation', 'apiKeys'] as const) for (const { id } of [...context.tables[table]]) context.remove(table, id)
    },
  }),
  startJob: call({
    body: { kind: nonEmpty },
    run(context, _, { kind }) {
      const job = context.insert('jobs', {
        id: context.id(), queue: 'default', kind, status: 'queued', attempt: 0, maximumAttempts: 10, progress: null, progressMessage: '',
        result: null, error: '', errorClass: null, cancelRequested: false, createdAt: context.now(), startedAt: null, finishedAt: null,
      })
      runJob(context, job.id)
      return job
    },
  }),
  // govengers/jobs livewireadapter: cancel a queued job at once, a running one at its next step; 409 once finished.
  cancelJob: call({
    run(context, { id }: { id: string }) {
      const job = context.get('jobs', id)
      if (job.status !== 'queued' && job.status !== 'running') throw new Refusal('conflict')
      // A running job stops at its runner's next step; a seeded one has no runner and stops at once.
      const atOnce = job.status === 'queued' || !runnersOf(context).has(job.id)
      return context.update('jobs', id, atOnce ? { status: 'cancelled', finishedAt: context.now() } : { cancelRequested: true }) as Job
    },
  }),
  // Only a dead job runs again; 409 for any other.
  retryJob: call({
    run(context, { id }: { id: string }) {
      if (context.get('jobs', id).status !== 'failed') throw new Refusal('conflict')
      const retried = context.update('jobs', id, { status: 'queued', attempt: 0, progress: null, progressMessage: '', startedAt: null, finishedAt: null }) as Job
      runJob(context, id)
      return retried
    },
  }),
  createTask: call({
    body: { id: optional(nonEmpty), title: nonEmpty, status: optional(oneOf(taskStatuses)) },
    run(context, _, { id = context.id(), title, status = 'backlog' }) {
      if (context.tables.tasks.some((task) => task.id === id)) throw new Refusal('conflict')
      const last = Math.max(0, ...context.tables.tasks.filter((task) => task.status === status).map((task) => task.position))
      return context.insert('tasks', { id, title, status, position: last + 1024, assignee: null, labels: [], body: '', createdAt: context.now() })
    },
  }),
  moveTask: call({
    body: { status: oneOf(taskStatuses), position: finite },
    run(context, { id }: { id: string }, body) {
      const moved = context.update('tasks', id, body)
      if (moved === undefined) throw new Refusal('not_found')
      return moved as Task
    },
  }),
  createApiKey: call({
    body: { name: nonEmpty, scopes: stringList, expiresAt: optional(nullable(time)) },
    run(context, _, { name, scopes, expiresAt = null }) {
      const id = context.id()
      const key: ApiKey = context.insert('apiKeys', { id, name, prefix: `demo_${id.slice(-8)}`, scopes, expiresAt, lastUsedAt: null, createdAt: context.now() })
      return { ...key, secret: `${key.prefix}.${Array.from({ length: 32 }, () => Math.floor(context.random() * 16).toString(16)).join('')}` }
    },
  }),
  revokeApiKey: call({
    run(context, { id }: { id: string }) {
      if (!context.remove('apiKeys', id)) throw new Refusal('not_found')
    },
  }),
  ...feedbackCalls,
  markNotificationRead: call({
    run(context, { id }: { id: string }) {
      const notification = context.shown('notifications', id)
      return notification.readAt === null ? context.update('notifications', id, { readAt: context.now() }) ?? notification : notification
    },
  }),
  markNotificationUnread: call({ run: (context, { id }: { id: string }) => context.update('notifications', context.shown('notifications', id).id, { readAt: null })! }),
  markAllNotificationsRead: call({
    run(context) {
      const at = context.now()
      for (const notification of context.rows('notifications').filter((candidate) => candidate.readAt === null)) context.update('notifications', notification.id, { readAt: at })
      return { unread: 0, needsYou: context.rows('notifications').filter((notification) => notification.open).length }
    },
  }),
  sendMessage: call({
    body: { id: optional(nonEmpty), text: nonEmpty, mode: optional(oneOf(['chat', 'guide', 'drive'])), about: optional(stringList) }, // mode and about steer the agent, the row does not keep them
    run(context, _, { id = context.id(), text: said }) {
      if (context.tables.conversation.some((message) => message.id === id)) throw new Refusal('conflict')
      return context.insert('conversation', { id, role: 'user', text: said, createdAt: context.now() }) as Message
    },
  }),
  // Runs the stored calls, once: a second answer finds the message decided (D111).
  decideWrites: call({
    body: { confirm: flag },
    run(context, { id }: { id: string }, { confirm }) {
      const approval = context.get('conversation', id).approval
      if (approval === undefined) throw new Refusal('not_found')
      if (approval.status !== 'pending') throw new Refusal('conflict')
      const writes = storedWrites.get(id) ?? []
      storedWrites.delete(id)
      let error: string | undefined
      if (confirm) {
        try {
          const changed = writes.flatMap((write) => write.changed?.() ?? [])[0]
          if (changed !== undefined) throw new Error(changed)
          for (const write of writes) (calls as Record<string, { run(context: Context, parameters: object, body: unknown): unknown }>)[write.call]?.run(context, write.parameters, write.body)
        } catch (refusal) {
          error = refusal instanceof Error ? refusal.message : String(refusal)
        }
      }
      const by = context.tables.users.find((user) => user.id === context.user)?.name ?? ''
      context.update('conversation', id, { approval: { ...approval, status: confirm ? 'approved' : 'declined', by, decidedAt: context.now(), error } })
    },
  }),
}

export const starter = define({
  name: 'starter',
  seed: seedTables,
  keep: ['users', 'settings'],
  tick,
  user: { table: 'users', id: 'usr-1' },
  start: (context) => {
    runnersOf(context).clear()
    for (const job of context.tables.jobs) if (job.status === 'running') runJob(context, job.id) // a seeded running job keeps moving
  },
  tables: {
    customers: {
      fields: {
        name: { type: 'string', search: true }, email: { type: 'string', search: true }, contact: { type: 'string', search: true }, city: { type: 'string', search: true }, plain: { type: 'string', sort: false, filter: false, search: true }, country: 'string',
        status: { type: 'enum', enum: customerStatuses }, tags: 'stringArray', revenue: 'float', waiting: 'float', overdue: 'float', late: 'bool', lastOrderAt: 'time', activeAt: 'time', createdAt: 'time', owner: 'string',
        // Only to be taken along in a file: nobody filters by a street.
        phone: { type: 'text', filter: false }, street: { type: 'text', filter: false }, postalCode: { type: 'text', filter: false }, note: { type: 'text', filter: false }, reason: { type: 'text', filter: false },
      },
      sort: ['name'],
      show: showCustomer,
      facets: ['status', 'country', 'owner', 'tags'],
      /** After zero to two colleagues, always the same ones per record. */
      presence(context, id) {
        const hash = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0)
        return context.tables.users.filter((user) => user.id !== context.user).filter((_, index) => (hash + index) % 3 === 0).slice(0, hash % 3).map(({ id: user, name }) => ({ id: user, display: name }))
      },
    },
    orders: {
      fields: {
        number: { type: 'string', search: true }, customerId: { type: 'string', sort: false }, customerName: { type: 'string', search: true }, country: 'string', status: { type: 'enum', enum: orderStatuses },
        total: 'float', currency: { type: 'enum', enum: ['EUR'] }, late: 'bool', held: 'bool', createdAt: 'time', dueAt: 'time', paidAt: 'time', shippedAt: 'time',
      },
      sort: ['-createdAt'],
      cursor: true,
      show: showOrder,
      item: ({ lines: _, ...order }) => order,
      facets: ['status', 'country'],
    },
    feedback: {
      fields: {
        text: { type: 'text', search: true }, about: { type: 'text', search: true }, page: { type: 'text', search: true }, createdByName: { type: 'string', search: true }, createdBy: { type: 'string', sort: false },
        type: { type: 'enum', enum: feedbackTypes }, severity: { type: 'enum', enum: feedbackSeverities }, status: { type: 'enum', enum: feedbackStatuses }, priority: 'int', doneIn: 'string', createdAt: 'time', updatedAt: 'time',
      },
      sort: ['-createdAt'],
      cursor: true,
      show: showFeedback,
      item: ({ environment: _, entries: __, screenshot: ___, ...report }) => report,
    },
    users: { fields: { name: { type: 'string', search: true }, email: { type: 'string', search: true }, role: { type: 'enum', enum: ['admin', 'member'] } }, sort: ['name'] },
    jobs: {
      fields: {
        queue: 'string', kind: { type: 'string', search: true }, status: { type: 'enum', enum: jobStatuses }, attempt: 'int',
        errorClass: { type: 'enum', enum: ['transient', 'permanent', 'lease_expired'], sort: false }, createdAt: 'time', finishedAt: 'time',
      },
      sort: ['-createdAt'],
      item: (job) => ({ ...job, result: null }), // govengers/jobs leaves the result out of the list's items
    },
    files: {
      fields: { name: { type: 'string', search: true }, type: 'string', size: 'int', status: { type: 'enum', enum: ['scanning', 'ready'] }, customerId: { type: 'string', sort: false }, createdAt: 'time' },
      sort: ['-createdAt'],
    },
    conversation: { fields: { role: { type: 'enum', enum: ['user', 'agent'] }, text: { type: 'text', search: true }, createdAt: 'time' }, sort: ['createdAt'] },
    tasks: {
      fields: {
        title: { type: 'string', search: true }, status: { type: 'enum', enum: taskStatuses }, position: 'float', assignee: 'string', labels: 'stringArray',
        body: { type: 'text', filter: false, search: true }, createdAt: 'time',
      },
      sort: ['position'],
    },
    apiKeys: { fields: { name: { type: 'string', search: true }, createdAt: 'time' }, sort: ['-createdAt'] },
    notifications: { fields: { title: { type: 'string', search: true }, readAt: 'time', createdAt: 'time' }, sort: ['-createdAt'], own: (context) => ({ to }) => to === undefined || to === context.user },
  },
  reads: {
    /** Who is signed in. */
    me: read((context) => context.get('users', context.user)),
    settings: read((context) => context.get('settings', 'settings')),
    billing: read((): never => {
      throw new Refusal('forbidden')
    }),
    notificationCount: read((context) => ({
      unread: context.rows('notifications').filter((notification) => notification.readAt === null).length,
      needsYou: context.rows('notifications').filter((notification) => notification.open).length,
    })),
    /** The twelve whole months before this one, then this one so far, oldest first. */
    ordersPerMonth: read((context): OrdersMonthSoFar[] => {
      const now = context.clock.now()
      const month = startOfMonth(now)
      const keyOf = (moment: Date): string => format(moment, 'yyyy-MM')
      return tally(context.tables.orders, Array.from({ length: 13 }, (_, index) => keyOf(subMonths(month, 12 - index))), keyOf)
        .map(({ key, ...sums }, index) => ({ month: key, ...sums, soFar: context.tables.orders.filter(({ createdAt }) => keyOf(new Date(createdAt)) === key && new Date(createdAt) <= subMonths(now, 12 - index)).length }))
    }),
    customerFigures: read((context, { id }: { id: string }) => figuresOf(context, id)),
    customerHistory: read((context, { id, limit }: { id: string; limit?: string }) => historyOf(context, id, Number(limit) || 50)),
    articles: read((): PriceListItem[] => Object.values(articles).map(([article, name, price, vat]) => ({ article, name, price, vat }))),
    needs: read(needsOf),
    lastDay: read(lastDayOf),
    sales: read((context) => salesOf(context.rows('orders'), context.clock.now())),
    revenueYear: read(revenueYearOf),
    revenueByCustomer: read(revenueByCustomerOf),
    customersSum: read(customersSumOf),
    ordersSum: read(ordersSumOf),
    ordersWaiting: read((context): OrdersWaiting => {
      const open = context.rows('orders').filter((order) => order.status === 'open')
      const sum = (orders: readonly Order[]): number => orders.reduce((total, order) => total + cents(order.total), 0) / 100
      const late = open.filter((order) => order.late)
      return { orders: open.length, total: sum(open), late: late.length, lateTotal: sum(late), at: context.now() }
    }),
  },
  calls,
  uploads: {
    uploadFile: upload({
      contentTypes: apiUploads.uploadFile.contentTypes,
      run(context, { customerId }: { name?: string; customerId?: string }, file) {
        if (customerId !== undefined && !context.tables.customers.some((customer) => customer.id === customerId)) throw new Refusal('invalid_request', { customerId: 'unknown customer' })
        const row: FileItem = context.insert('files', { id: uuidv7(), ...file, status: 'scanning', customerId: customerId ?? null, createdAt: context.now() })
        context.after(context.latency * 6, () => context.update('files', row.id, { status: 'ready' }))
        return row
      },
    }),
  },
  // The descriptors as the generator writes them, with their own REST paths (api.ts).
  api: { live: apiReads, calls: apiCalls, uploads: apiUploads, downloads: apiDownloads },
})

