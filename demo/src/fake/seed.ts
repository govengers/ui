// The starter world's rows, the same ones for the same moment and seed. The orders are played, not
// rolled: a regular orders in its rhythm, the money comes some days later, the parcel leaves the
// working day after; whatever would lie in the future has not happened yet. So a status, its dates,
// a customer's revenue and the figures on the start pages can only agree.

import { addDays, isWeekend, startOfMonth, subMonths } from 'date-fns'
import type { Address, ApiKey, CustomerRow, FileItem, Job, Message, Notification, OrderLine, OrderRow, Settings, Tables, Task, TaskStatus, User } from './data'
import { dayOf } from '../../../ui/dates'
import { seedNotes } from './customers'
import { articles, company, left, locals, newcomers, occasionals, onHold, people, phoneOf, regulars, type Article, type Client } from './people'
import { contacts, faceOf, pictureOf } from './pictures'
import { seedFeedback } from './reports'

/** Days until an order is due. */
export const paymentDays = 10
const day = 86_400_000
/** How much coffee goes out in a month, January first: the summer is quiet, December is not. */
const season = [0.92, 0.95, 1, 1.02, 1, 0.92, 0.8, 0.84, 1, 1.08, 1.2, 1.3]
/** The public holidays that have the same date every year. */
const holidays = new Set(['1-1', '5-1', '10-3', '12-25', '12-26'])
const closed = (date: Date): boolean => isWeekend(date) || holidays.has(`${date.getMonth() + 1}-${date.getDate()}`)

interface Played {
  customer: number
  at: number
  lines: OrderLine[]
  fate: 'normal' | 'draft' | 'unpaid' | 'cancelled'
}

export const addressOf = ({ street, postalCode, city, country }: CustomerRow): Address => ({ street, postalCode, city, country })

export function orderLine(article: Article, quantity: number, country: string): OrderLine {
  const [number, name, price, vat] = articles[article]
  return { article: number, name, quantity, price, vat: country === 'DE' ? vat : 0 }
}

/** The address part of a name: "Klinikum Auental, Cafeteria" to "klinikumauental". */
export function slug(text: string): string {
  return (text.split(',')[0] ?? text).toLowerCase().replaceAll('ß', 'ss').normalize('NFKD').replace(/[^a-z0-9]/g, '')
}

export function seedTables({ now, random }: { now: number; random: () => number }): Tables {
  const pick = <Value>(values: readonly Value[]): Value => values[Math.floor(random() * values.length)] as Value
  const between = (low: number, high: number): number => low + Math.floor(random() * (high - low + 1))
  const iso = (moment: number): string => new Date(moment).toISOString()
  /** The same day at some minute of the working hours, or the next working day. */
  const working = (moment: number, from = 8, to = 16): number => {
    let date = new Date(moment)
    while (closed(date)) date = addDays(date, 1)
    return date.setHours(between(from, to), between(0, 59), 0, 0)
  }
  const start = startOfMonth(subMonths(now, 12)).getTime()

  const users: User[] = people.map(([name, role], index) => ({ id: `usr-${index + 1}`, name, email: `${slug(name.split(' ')[0] ?? name)}@${company.email.split('@')[1] ?? ''}`, role, avatar: null, mailOrders: false, mailPaid: index === 0, mailLate: index < 2, mailWeekly: index === 0 }))

  const played: Played[] = []
  const customers: CustomerRow[] = []

  function addCustomer(client: Client, since: number, patch: Partial<CustomerRow> = {}): number {
    const local = locals[client.country] ?? locals['DE']!
    const index = customers.length
    // Rolled for everybody, also for those who have a name of their own: the rows after it stay as they are.
    const contact = `${pick(local.first)} ${pick(local.last)}`
    const known = contacts[client.name]
    customers.push({
      id: `cus-${String(index + 1).padStart(3, '0')}`, name: client.name, email: `orders@${slug(client.name)}.example`,
      contact: known ?? contact, contactPicture: known === undefined ? null : faceOf(known), phone: phoneOf(client.country, index), picture: pictureOf(client.name), street: `${pick(local.street)} ${between(1, 88)}`, postalCode: client.postalCode, city: client.city, country: client.country,
      status: 'active', tags: [...(client.tags ?? [])], note: '', reason: '', createdAt: iso(since), owner: `usr-${(index % 5) + 1}`, ...patch,
    })
    return index
  }
  function play(customer: number, at: number, basket: readonly (readonly [Article, number])[], fate: Played['fate'] = 'normal'): void {
    const placed = working(at)
    if (placed <= now) played.push({ customer, at: placed, fate, lines: basket.map(([article, quantity]) => orderLine(article, quantity, customers[customer]!.country)) })
  }
  /** What somebody buys now and then: one to three articles, a small number of each. */
  function shopping(): [Article, number][] {
    const count = between(1, 3)
    const choice: Article[] = ['HB', 'ES', 'FI', 'GU', 'HU', 'EB', 'DC', 'OT', 'PF', 'CL']
    return Array.from({ length: count }, () => choice.splice(between(0, choice.length - 1), 1)[0]!).map((article) => [article, article === 'PF' || article === 'CL' ? between(1, 3) : between(3, 14)])
  }

  for (const [index, client] of regulars.entries()) {
    const customer = addCustomer(client, working(start - between(60, 1100) * day))
    const own = played.length
    for (let at = start + ((index * 3) % client.every) * day; at <= now; at += client.every * day) {
      const [main, ...others] = client.basket
      const basket = [main!, ...others.filter(() => random() < 0.8)].map(([article, usual]): [Article, number] => [article, Math.max(1, Math.round(usual * season[new Date(at).getMonth()]! * (0.8 + random() * 0.4)))])
      if (random() < 0.08) basket.push(pick([['GR', 1], ['CL', 2], ['PF', 2]] as [Article, number][]).slice() as [Article, number])
      play(customer, at, basket)
    }
    // Two who are usually on time and are not this month: their last order past its due date is still open.
    if (index === 5 || index === 8) {
      const late = played.slice(own).filter((order) => now - order.at > (paymentDays + 1) * day).at(-1)
      if (late) late.fate = 'unpaid'
    }
    if (index === 1 || index === 6 || index === 12) play(customer, now - between(1, 20) * 3_600_000, client.basket.map(([article, usual]) => [article, usual]), 'draft')
  }

  for (const [index, client] of occasionals.entries()) {
    const orders = Array.from({ length: between(1, 5) }, () => start + random() * (now - start - 12 * day)).sort((a, b) => a - b)
    if (index % 9 === 4) orders.push(now - between(0, 8) * day)
    const signed = working(random() < 0.4 ? orders[0]! - between(1, 5) * day : start - between(20, 900) * day, 8, 9)
    const tags = /Kita|Stadt|Bürger|Schule|School|schule/.test(client.name) ? ['public sector'] : random() < 0.35 ? ['rental machine'] : []
    const customer = addCustomer({ ...client, tags }, signed)
    for (const at of orders) play(customer, Math.max(at, signed + day), shopping(), random() < 0.05 ? 'cancelled' : 'normal')
  }
  for (const client of onHold) {
    const customer = addCustomer(client, start - between(20, 700) * day, { status: 'onHold', reason: client.note })
    for (let at = start + between(3, 60) * day; at < now - (client.days + 30) * day; at += between(35, 80) * day) play(customer, at, shopping())
    play(customer, now - client.days * day, shopping(), 'unpaid')
  }
  for (const client of left) {
    const customer = addCustomer(client, start - between(60, 900) * day, { status: 'churned', reason: client.note })
    const last = subMonths(now, client.months).getTime()
    play(customer, last, shopping())
    for (let at = last - between(20, 40) * day; at > start; at -= between(20, 45) * day) play(customer, at, shopping())
  }
  for (const [index, client] of newcomers.entries()) {
    const customer = addCustomer(client, Math.min(now, working(now - client.days * day, 8, 8)), { note: client.note, ...(index === 0 ? { owner: 'usr-1' } : {}) })
    if (index === 3) play(customer, now - 2 * day, [['HB', 24], ['ES', 16]], 'draft')
  }

  played.sort((one, other) => one.at - other.at)
  const orders = played.map(({ customer, at, lines, fate }, index): OrderRow => {
    const order: OrderRow = {
      id: `ord-${String(index + 1).padStart(4, '0')}`, customerId: customers[customer]!.id, number: `SO-${10001 + index}`, status: 'open', lines, createdAt: iso(at),
      // Some minutes to some hours later, and never rolled: the rows after it stay as they are.
      confirmedAt: iso(Math.min(now, at + (7 + (index * 37) % 170) * 60_000)), dueAt: iso(at + paymentDays * day), paidAt: null, shippedAt: null, cancelledAt: null, reason: '',
      country: customers[customer]!.country,
    }
    if (fate === 'draft') return { ...order, status: 'draft', confirmedAt: null, dueAt: null }
    if (fate === 'unpaid') return order
    if (fate === 'cancelled') return { ...order, status: 'cancelled', cancelledAt: iso(Math.min(now, working(at + day))), reason: pick(['Ordered twice', 'Wanted the delivery earlier than we could', 'Machine broke down, no use for it']) }
    const paid = working(at + between(1, random() < 0.7 ? 4 : 9) * day, 9, 15)
    if (paid > now) return order
    const shipped = working(paid + between(1, 3) * day, 13, 16)
    return shipped > now ? { ...order, status: 'paid', paidAt: iso(paid) } : { ...order, status: 'shipped', paidAt: iso(paid), shippedAt: iso(shipped), shippedTo: addressOf(customers[customer]!) }
  })

  return { feedback: seedFeedback(users, now), customers, orders, users, customerNotes: seedNotes(customers, orders, users, now), ...everythingElse(now, customers, orders, users) }
}

/** One table for each block that needs another kind of row. */
function everythingElse(now: number, customers: readonly CustomerRow[], orders: readonly OrderRow[], users: readonly User[]): Omit<Tables, 'feedback' | 'customers' | 'customerNotes' | 'orders' | 'users'> {
  const at = (daysAgo: number): string => new Date(now - daysAgo * day).toISOString()
  const job = (patch: Partial<Job> & Pick<Job, 'id' | 'kind' | 'status' | 'createdAt'>): Job => ({
    queue: 'default', attempt: 1, maximumAttempts: 10, progress: null, progressMessage: '', result: null,
    error: '', errorClass: null, cancelRequested: false, startedAt: patch.createdAt, finishedAt: null, ...patch,
  })
  const jobs: Job[] = [
    job({ id: 'job-1', kind: 'export', status: 'succeeded', progress: 100, result: { fileId: 'fil-3', rows: 1240 }, createdAt: at(2), finishedAt: at(2) }),
    job({ id: 'job-2', kind: 'import', status: 'failed', attempt: 10, progress: 60, progressMessage: 'row 214 of 356', error: 'the address service did not answer', errorClass: 'transient', createdAt: at(0.312), finishedAt: at(0.31) }),
    job({ id: 'job-3', kind: 'report', status: 'running', progress: 40, progressMessage: 'month 5 of 12', createdAt: at(0.01) }),
  ]
  const files = ([
    ['supply-agreement-2026.pdf', 'application/pdf', 248_331], ['logo-for-cups.png', 'image/png', 40_960], ['price-list-january.csv', 'text/csv', 8_214],
    ['tasting-notes.txt', 'text/plain', 2_301], ['machine-corner.jpg', 'image/jpeg', 1_532_118],
  ] as const).map(([name, type, size], index): FileItem => ({ id: `fil-${index + 1}`, name, type, size, status: 'ready', customerId: customers[index]?.id ?? null, url: null, createdAt: at(10 - index) }))
  const conversation: Message[] = [
    { id: 'msg-1', role: 'user', text: 'Which customers in Germany are on hold?', createdAt: at(0.02) },
    { id: 'msg-2', role: 'agent', text: 'I filtered the [customer list](/ui/blocks/AgentDock?country=Germany&status=on-hold) to **Germany** and **on hold**.', createdAt: at(0.019) },
  ]
  const taskRows: [string, TaskStatus, number | null, string[]][] = [
    ['Write the onboarding guide', 'backlog', null, ['docs']], ['Dark mode for the invoice PDF', 'backlog', 3, ['design']], ['Rate limit the public API', 'backlog', null, ['security']],
    ['Import customers from CSV', 'todo', 2, ['feature']], ['Nightly export to S3', 'todo', 4, ['ops']], ['Fix the timezone in reminders', 'todo', 0, ['bug']],
    ['Board drag and drop', 'doing', 0, ['feature']], ['Markdown in task descriptions', 'doing', 1, ['feature']], ['Command palette', 'review', 5, ['feature']],
    ['Upgrade to PostgreSQL 18', 'done', 6, ['ops']], ['Login with GitHub', 'done', 1, ['auth']],
  ]
  const perStatus = new Map<TaskStatus, number>()
  const tasks = taskRows.map(([title, status, assignee, labels], index): Task => {
    const position = ((perStatus.get(status) ?? 0) + 1) * 1024
    perStatus.set(status, position / 1024)
    return {
      id: `tsk-${String(index + 1).padStart(2, '0')}`, title, status, position, assignee: assignee === null ? null : (users[assignee]?.id ?? null), labels,
      body: `## ${title}\n\n- [ ] Plan\n- [ ] Build\n- [ ] Review`, createdAt: at(20 - index),
    }
  })
  const paid = [...orders].filter((order) => order.paidAt !== null).sort((one, other) => (one.paidAt! < other.paidAt! ? 1 : -1))[0]
  const fresh = [...customers].sort((one, other) => (one.createdAt < other.createdAt ? 1 : -1))[0]
  const asked = customers.find((customer) => customer.status === 'onHold')
  const toShip = orders.filter((order) => order.status === 'paid').sort((one, other) => one.createdAt.localeCompare(other.createdAt))[0]
  const notifications: Notification[] = ([
    { id: 'ntf-1', title: 'The customer export is ready', body: null, route: null, kind: 'export', by: null, open: false, due: null, createdAt: at(2), readAt: at(1.9) },
    { id: 'ntf-2', title: 'The import of the address list stopped', body: 'The address service did not answer. Nothing was changed.', route: null, kind: 'import', by: null, open: false, due: null, createdAt: at(0.31), readAt: at(0.02) },
    { id: 'ntf-6', title: `${users[4]?.name ?? ''} asks you to ship ${toShip?.number ?? ''}`, body: `“${customers.find(({ id }) => id === toShip?.customerId)?.name ?? ''} called, they are down to their last bag.”`, route: `/orders/${toShip?.id ?? ''}`, kind: 'request', by: users[4]?.name ?? null, open: true, due: dayOf(new Date(now + day)), createdAt: at(0.9), readAt: at(0.8) },
    { id: 'ntf-3', title: `${users[2]?.name ?? ''} asks you to release ${asked?.name ?? ''}`, body: '“They promised to pay by Friday. May we ship the next order?”', route: `/customers/${asked?.id ?? ''}`, kind: 'request', by: users[2]?.name ?? null, open: true, due: null, createdAt: at(0.14), readAt: null },
    { id: 'ntf-4', title: `Order ${paid?.number ?? ''} was paid`, body: null, route: `/orders/${paid?.id ?? ''}`, kind: 'payment', by: null, open: false, due: null, createdAt: paid?.paidAt ?? at(0.9), readAt: null },
    { id: 'ntf-5', title: `${users[1]?.name ?? ''} handed you ${fresh?.name ?? ''}`, body: `A new customer from ${fresh?.city ?? ''}.`, route: `/customers/${fresh?.id ?? ''}`, kind: 'customer', by: users[1]?.name ?? null, open: false, due: null, createdAt: at(0.01), readAt: null },
  ] satisfies Notification[]).map((each) => ({ ...each, to: users[0]!.id }))
  const settings: Settings[] = [{ id: 'settings', companyName: company.name, supportEmail: company.email, timezone: 'Europe/Berlin', language: 'en' }]
  const apiKeys: ApiKey[] = [
    { id: 'key-1', name: 'Web shop', prefix: 'demo_01k3v8qz', scopes: ['customers:read', 'orders:read', 'orders:write'], expiresAt: new Date(now + 60 * day).toISOString(), lastUsedAt: at(0.003), createdAt: at(40) },
    { id: 'key-2', name: 'Address import from the old system', prefix: 'demo_01jx52mh', scopes: ['customers:write'], expiresAt: at(3), lastUsedAt: at(96), createdAt: at(120) },
    { id: 'key-3', name: 'Label printer', prefix: 'demo_01k1c7ne', scopes: ['orders:read'], expiresAt: new Date(now + 4 * day).toISOString(), lastUsedAt: at(0.8), createdAt: at(86) },
    { id: 'key-4', name: 'Monthly report', prefix: 'demo_01k6r0wb', scopes: ['customers:read', 'orders:read'], expiresAt: null, lastUsedAt: null, createdAt: at(2) },
  ]
  return { jobs, files, conversation, tasks, notifications, settings, apiKeys }
}
