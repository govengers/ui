// The scripted fake agent (D30): no model, no backend. It watches the conversation table of the
// fake engine and answers every new user message after a short pause with a canned,
// keyword-matched reply; replies that can show or do something carry a DrivePlan, kept in
// `plans` by message id (a real backend puts the plan on the message). The plans target what the
// AgentDock demo page renders (search field, filter button, a facet chip) and the demo app's
// theme select, because the dock lives on that route: navigating elsewhere would unmount it.

import type { DrivePlan } from '../../../ui/agent/types'
import type { CitationSource } from '../../../ui/Citation/citations'
import type { AgentStep } from '../../../ui/blocks/AgentDock/steps'
import { formatCurrency, formatDateTime, formatNumber } from '../../../ui/format'
import { uuidv7 } from '../api/runtime'
import type { Message, OrderRow, Tables } from './data'
import type { Store as WorldStore } from './world'

/** The plan of each agent message that has one, by message id. */
export const plans = new Map<string, DrivePlan>()

/** What an answer rests on, by message id; for AgentDock's `sourcesOf`. */
const sources = new Map<string, CitationSource[]>()
export function sourcesOf(message: { id: string }): CitationSource[] | undefined {
  return sources.get(message.id)
}

/** What the person can answer with one press, by message id; for AgentDock's `repliesOf`. */
const replies = new Map<string, string[]>()
export function repliesOf(message: { id: string }): string[] | undefined {
  return replies.get(message.id)
}

/** The calls behind each pending approval, by message id: kept on the server's side, never sent to the browser. */
export const storedWrites = new Map<string, { call: string; parameters: Record<string, string>; body?: unknown; /** Why it is no longer what was shown and approved. */ changed?: () => string | undefined }[]>()

/** What went along with a question, by its message id: the record that was open. */
export const about = new Map<string, string[]>()

/** For AgentDock's `planOf`. */
export function planOf(message: { id: string }): DrivePlan | undefined {
  return plans.get(message.id)
}

/** The AgentDock demo's route: the page whose targets the plans point at. */
export const demoPath = '/ui/blocks/AgentDock'

type Store = WorldStore<Tables>

export interface Reply {
  text: string
  plan?: DrivePlan
  /** What the agent does before it answers, one after the other: said while it runs and afterwards. */
  steps?: { doing: string; label: string; detail?: string; status?: 'done' | 'failed' }[]
  sources?: CitationSource[]
  /** Short answers the person can give with one press; for AgentDock's `repliesOf`. */
  replies?: string[]
  /** The name of a customer the reply asks to delete. */
  deletes?: string
  /** The run fails after `text` with this reason. */
  error?: string
  /** Only the first run: tried again it goes through. */
  once?: { text: string; error: string }
}

const numbers = ['none', 'one', 'two', 'three', 'four', 'five']
const net = (order: OrderRow): number => order.lines.reduce((sum, line) => sum + line.quantity * line.price, 0)
/** One word, which no line breaks: "Oct 14". */
const day = (at: string): string => formatDateTime(at, 'en', { month: 'short', day: 'numeric' }).replace(' ', '\u00A0')

const create = /\b(?:create|add|new)\s+(?:a\s+)?(?:new\s+)?customer\b(?:\s+(?:called|named))?\s*(.*)$/i

/** Who is on hold, read from the tables, so the answer is true for the data on screen. */
function onHold({ customers, orders }: Pick<Tables, 'customers' | 'orders'>): Reply {
  const held = customers.filter((customer) => customer.status === 'onHold')
  const lines = held.slice(0, 4).map(({ id, name }) => {
    const last = orders.filter((order) => order.customerId === id).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0]
    return `- **${name}**: ${last ? `[${last.number}](${demoPath}?status=open&order=${last.number}), ${day(last.createdAt)}, ${formatCurrency(net(last), 'en', 'EUR')}` : 'nothing yet'}`
  })
  return {
    text: held.length === 0
      ? 'No customer is on hold.'
      : `**${held.length} ${held.length === 1 ? 'customer** is' : 'customers** are'} on hold${lines.length < held.length ? `. The first ${numbers[lines.length]}, with their last orders` : ', with their last orders'}:\n\n${lines.join('\n')}\n\nBilling did not answer, so I cannot say what is still to be paid. [Open the customers on hold](${demoPath}?status=on-hold).`,
    steps: [
      { doing: 'Searching customers for "on hold"', label: 'Searched customers for "on hold"', detail: `${held.length} found` },
      { doing: 'Asking billing for the open amounts', label: 'Asked billing for the open amounts', detail: 'Billing cannot be reached', status: 'failed' },
      { doing: 'Reading their last orders', label: 'Read their last orders', detail: `${orders.filter((order) => held.some(({ id }) => id === order.customerId)).length} orders` },
    ],
  }
}

/** The oldest orders that nobody has paid, as a table, with the rule they are counted by. */
function overdue({ customers, orders }: Pick<Tables, 'customers' | 'orders'>, now = Date.now()): Reply {
  const late = orders.filter((order) => order.status === 'open' && order.dueAt !== null && Date.parse(order.dueAt) < now).sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))
  const rows = late.slice(0, 4).map((order) => `| [${order.number}](${demoPath}?status=overdue&order=${order.number}) | ${customers.find((customer) => customer.id === order.customerId)?.name ?? ''} | ${day(order.dueAt!)} | ${formatNumber(net(order), 'en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} |`)
  const total = formatCurrency(late.reduce((sum, order) => sum + net(order), 0), 'en', 'EUR')
  return {
    text: late.length === 0
      ? 'Every order that is due has been paid.'
      : `**${total}** net is past its due day, in ${late.length} orders [1].${rows.length < late.length ? ` The ${numbers[rows.length]} oldest:` : ''}\n\n| Order | Customer | Due | EUR net |\n| --- | --- | --- | ---: |\n${rows.join('\n')}\n\n${rows.length < late.length ? `[See all ${late.length} overdue orders](${demoPath}?status=overdue)\n\n` : ''}A reminder goes out after 14 days, not before [2]. Shall I check which of them are that late?`,
    ...(late.length === 0 ? {} : { replies: ['Yes, check', 'No, that was all'] }),
    steps: [
      { doing: 'Reading the open orders', label: 'Read the open orders', detail: `${orders.filter((order) => order.status === 'open').length} open, ${late.length} past their due day` },
      { doing: 'Looking up when a reminder goes out', label: 'Looked up when a reminder goes out', detail: 'Terms of payment' },
    ],
    sources: [
      { title: 'Orders', place: `Status open, due before today: ${late.length}`, icon: 'package', href: `${demoPath}?status=overdue` },
      { title: 'Terms of payment', place: 'Section 3, valid since Jul 1, 2026', quote: 'Invoices are due after 10 days. The first reminder is sent 14 days after the due day and costs nothing.', icon: 'file-text' },
    ],
  }
}

/** Of those the ones a reminder may go out for: more than 14 days late. */
function reminders({ customers, orders }: Pick<Tables, 'customers' | 'orders'>, now = Date.now()): Reply {
  const old = orders.filter((order) => order.status === 'open' && order.dueAt !== null && Date.parse(order.dueAt) < now - 14 * 86_400_000)
  const lines = old.slice(0, 5).map((order) => `- [${order.number}](${demoPath}?status=open&order=${order.number}), ${customers.find((customer) => customer.id === order.customerId)?.name ?? ''}`)
  return {
    text: old.length === 0 ? 'None of them is that old yet.' : `**${old.length}** of them are more than 14 days late${lines.length < old.length ? `, the first ${numbers[lines.length]}` : ''}:\n\n${lines.join('\n')}`,
    steps: [{ doing: 'Comparing the due days', label: 'Compared the due days', detail: `${old.length} found` }],
  }
}

/** What was ordered in the last 30 days against the 30 before them. Its first run breaks off. */
function comparison({ orders }: Pick<Tables, 'orders'>, now = Date.now()): Reply {
  const within = (from: number, to: number) => orders.filter((order) => !['draft', 'cancelled'].includes(order.status) && Date.parse(order.createdAt) > now - from * 86_400_000 && Date.parse(order.createdAt) <= now - to * 86_400_000)
  const [recent, before] = [within(30, 0), within(60, 30)]
  const worth = (some: readonly OrderRow[]): string => formatCurrency(some.reduce((sum, order) => sum + net(order), 0), 'en', 'EUR')
  return {
    text: `**${recent.length} orders** came in the last 30 days, together ${worth(recent)} net. In the 30 days before there were ${before.length}, together ${worth(before)}.`,
    steps: [{ doing: 'Adding up the orders', label: 'Added up the orders', detail: `${recent.length + before.length} orders in 60 days` }],
    once: { text: `**${recent.length} orders** came in the last`, error: 'The model did not answer in time.' },
  }
}

/** What the application knows about the record that went along with a question. */
function aboutCustomer(ids: readonly string[], { customers, orders }: Pick<Tables, 'customers' | 'orders'>): Reply | undefined {
  const customer = customers.find(({ id }) => ids.includes(id))
  if (!customer) return undefined
  const theirs = orders.filter((order) => order.customerId === customer.id)
  const open = theirs.filter((order) => order.status === 'open')
  const worth = formatCurrency(open.reduce((sum, order) => sum + net(order), 0), 'en', 'EUR')
  return {
    text: `**${customer.name}** in ${customer.city} has ${open.length === 0 ? 'no open order' : `${open.length} open ${open.length === 1 ? 'order' : 'orders'}, together ${worth} net`} [1].`,
    steps: [{ doing: `Reading the orders of ${customer.name}`, label: `Read the orders of ${customer.name}`, detail: `${theirs.length} orders, ${open.length} open` }],
    sources: [{ title: customer.name, place: `Orders of this customer: ${theirs.length}`, icon: 'users', href: `${demoPath}?status=open` }],
  }
}

/** The canned answer to a user message; `tables` are what it looks things up in, `ids` the records that went along with it. */
export function replyTo(text: string, tables: Pick<Tables, 'customers' | 'orders'> = { customers: [], orders: [] }, ids: readonly string[] = []): Reply {
  const creating = create.exec(text.trim())
  if (creating) {
    const name = (creating[1] ?? '').replace(/["'.!?]/g, '').trim() || 'Kiosk am Nordpark'
    const there = tables.customers.find((customer) => customer.name.toLowerCase() === name.toLowerCase())
    if (there) return { text: `**${there.name}** is a customer already, in ${there.city}. I have not added them twice.` }
    return {
      text: `I look for ${name} first, so that we do not add it twice, and then open the form. You fill it in and save.`,
      plan: {
        goal: `Open the form for ${name}`,
        steps: [
          { kind: 'navigate', path: demoPath, say: 'Opening the customer list' },
          { kind: 'fill', target: { field: 'search' }, value: name, say: `Searching for ${name}`, ask: `Type ${name} here: a customer who is there already shows in the list.` },
          { kind: 'click', target: { action: 'createCustomer' }, say: `Opening the form for ${name}`, ask: 'Nobody by that name? Then press here for the form.' },
        ],
      },
    }
  }
  if (/\bfilter/i.test(text)) {
    return {
      text: 'The filter sits next to the search field; every active filter shows as a chip below it.',
      plan: {
        goal: 'Show the filter',
        steps: [
          { kind: 'navigate', path: demoPath, say: 'Opening the customer list' },
          { kind: 'spotlight', target: { action: 'filter' }, say: 'This opens the fields you can filter by.' },
          { kind: 'spotlight', target: { selector: '[data-facet]' }, say: 'What the list is filtered by stands here as a chip. The Filter button takes it away.' },
        ],
      },
    }
  }
  if (/\b(dark mode|dark|theme)\b/i.test(text)) {
    return {
      text: 'The theme switch is in the top bar.',
      plan: {
        goal: 'Switch to dark mode',
        steps: [{ kind: 'fill', target: { selector: '.controls label:nth-of-type(2) select' }, value: 'dark', say: 'Pick dark here, or auto to follow your system.' }],
      },
    }
  }
  const deleting = /\bdelete\s+(?:the\s+)?customer\s+(.+)$/i.exec(text.trim())
  if (deleting) return { text: 'This deletes the customer for everyone, with all of their orders and notes. Check it first.', deletes: (deleting[1] ?? '').replace(/["'.!?]/g, '').trim() }
  if (/\bon hold\b/i.test(text)) return onHold(tables)
  if (/\b(overdue|not paid|past due)\b/i.test(text)) return overdue(tables)
  if (/^yes, check/i.test(text)) return reminders(tables)
  if (/^no, that was all/i.test(text)) return { text: 'All right. They are under Orders, status open.' }
  if (/\bcompare\b/i.test(text)) return comparison(tables)
  return aboutCustomer(ids, tables) ?? { text: 'I can\n\n- create a customer: "create a customer Kiosk am Nordpark"\n- show you **where the filter is**: "where is the filter"\n- switch the theme: "dark mode"' }
}

/** The steps as they stand after `ended` of them; the next one runs. */
function stepsAfter(steps: NonNullable<Reply['steps']>, ended: number): AgentStep[] {
  return steps.slice(0, ended + 1).map((step, index) => (index < ended ? { id: String(index), label: step.label, status: step.status ?? 'done', detail: step.detail } : { id: String(index), label: step.label, doing: step.doing, status: 'running' }))
}

/** Stores the delete under the message and says what the user approves. */
function askToDelete(store: Store, id: string, name: string): Partial<Message> {
  const customer = store.tables.customers.find(row => row.name.toLowerCase() === name.toLowerCase())
  if (!customer) return { text: `There is no customer called "${name}".` }
  // What goes along with it, for the server deletes that, too: these and no others were approved.
  const along = () => [store.tables.orders, store.tables.customerNotes].map((rows) => rows.filter((row) => row.customerId === customer.id).map((row) => row.id))
  const shown = along()
  const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`
  const said = ([orders, notes]: string[][]): string => `${count(orders!.length, 'order')}, ${count(notes!.length, 'note')}`
  storedWrites.set(id, [{ call: 'deleteCustomer', parameters: { id: customer.id }, changed: () => (along().join() === shown.join() ? undefined : `${customer.name} has other orders or notes by now (${said(along())}). Nothing was deleted: ask once more.`) }])
  const details = [{ label: 'Name', value: customer.name }, { label: 'Email', value: customer.email }, { label: 'Also deleted', value: said(shown) }]
  return { approval: { status: 'pending', writes: [{ title: `Delete customer ${customer.name}`, details, danger: true }] } }
}

/** The message as it stands when the agent is through with it. */
function whole(store: Store, id: string, reply: Reply, at: number): Partial<Message> {
  if (reply.plan) plans.set(id, reply.plan)
  if (reply.replies) replies.set(id, reply.replies)
  return {
    text: reply.text, streaming: false, endedAt: new Date(at).toISOString(),
    ...(reply.steps === undefined ? {} : { steps: stepsAfter(reply.steps, reply.steps.length) }), ...(reply.error === undefined ? {} : { error: reply.error }),
    ...(reply.deletes === undefined ? {} : askToDelete(store, id, reply.deletes)),
  }
}

/** Two exchanges, inserted once, so that the dock opens on a conversation: an answer from the data, and one with a plan. Before the agent starts: it answers what is new. */
export function seedExchange<S extends Store>(store: S): S {
  if (store.tables.conversation.some(message => message.id === 'demo-user-1')) return store
  const now = Date.now()
  for (const [number, text, ago, took] of [[0, 'Which orders are overdue?', 240_000, 9_000], [1, 'Create a customer Kiosk am Nordpark', 60_000, 2_000]] as const) {
    const reply = replyTo(text, store.tables)
    if (reply.sources) sources.set(`demo-agent-${number}`, reply.sources)
    const row = { text: '', createdAt: new Date(now - ago).toISOString() }
    store.insert('conversation', { ...row, id: `demo-user-${number}`, role: 'user', text })
    store.insert('conversation', { ...row, id: `demo-agent-${number}`, role: 'agent', createdAt: new Date(now - ago + 1000).toISOString(), ...whole(store, `demo-agent-${number}`, reply, now - ago + 1000 + took) })
  }
  return store
}

/** Answers every user message that arrives after the start; returns the stop function, which says whether it ended a run it had begun. */
export function startFakeAgent(store: Store, options: { delay?: number; interval?: number; /** A question that is answered once more, by its id. */ again?: string | undefined } = {}): () => boolean {
  const working = new Map<string, AgentStep[]>()
  const later = (run: () => void, share = 1): void => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      run()
    }, (options.delay ?? 600) * share)
    timers.add(timer)
  }
  /** One message that streams: a step at a time, then the text in lumps, as a model writes it. */
  function work(reply: Reply, id = uuidv7(), ended = 0, words = 0): void {
    const steps = reply.steps ?? []
    const all = reply.text.split(' ')
    if (reply.sources) sources.set(id, reply.sources) // before the first word: its numbers are links from the start
    if (ended === 0 && words === 0) store.insert('conversation', { id, role: 'agent', text: '', createdAt: new Date().toISOString(), streaming: true })
    if (words >= all.length) {
      working.delete(id)
      store.update('conversation', id, whole(store, id, reply, Date.now()))
      return
    }
    const now = stepsAfter(steps, ended)
    working.set(id, now)
    store.update('conversation', id, { ...(steps.length > 0 ? { steps: now } : {}), text: all.slice(0, words).join(' ') })
    if (ended < steps.length) later(() => work(reply, id, ended + 1))
    else later(() => work(reply, id, ended, words + 6), 0.2)
  }
  const seen = new Set(store.tables.conversation.map(message => message.id).filter(id => id !== options.again))
  const timers = new Set<ReturnType<typeof setTimeout>>()
  // ponytail: polls the table; the store has no subscribe, add one if a second watcher appears.
  const poll = setInterval(() => {
    const fresh: Message[] = store.tables.conversation.filter(message => !seen.has(message.id))
    for (const message of fresh) {
      seen.add(message.id)
      if (message.role !== 'user') continue
      const { once, ...reply } = replyTo(message.text, store.tables, about.get(message.id))
      later(() => work(once && message.id !== options.again ? { ...reply, ...once } : reply))
    }
  }, options.interval ?? 300)
  return () => {
    clearInterval(poll)
    for (const timer of timers) clearTimeout(timer)
    // As a server does when a run is cancelled: no step and no message stays open.
    for (const [id, steps] of working) store.update('conversation', id, { ...(store.tables.conversation.find((message) => message.id === id)?.text ? { stopped: true } : { text: 'Stopped.' }), streaming: false, endedAt: new Date().toISOString(), steps: steps.map(step => (step.status === 'running' ? { ...step, status: 'declined' } : step)) })
    return working.size > 0
  }
}
