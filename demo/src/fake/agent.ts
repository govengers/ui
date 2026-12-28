// The scripted fake agent (D30): no model, no backend. It watches the conversation table of the
// fake engine and answers every new user message after a short pause with a canned,
// keyword-matched reply; replies that can show or do something carry a DrivePlan, kept in
// `plans` by message id (a real backend puts the plan on the message). The plans target what the
// AgentDock demo page renders (search field, filter button, a facet chip) and the demo app's
// theme select, because the dock lives on that route: navigating elsewhere would unmount it.

import type { DrivePlan } from '../../../ui/agent/types'
import type { AgentStep } from '../../../ui/blocks/AgentDock/steps'
import { uuidv7 } from '../api/runtime'
import type { Message, Tables } from './data'
import type { Store as WorldStore } from './world'

/** The plan of each agent message that has one, by message id. */
export const plans = new Map<string, DrivePlan>()

/** The calls behind each pending approval, by message id: kept on the server's side, never sent to the browser. */
export const storedWrites = new Map<string, { call: string; parameters: Record<string, string>; body?: unknown }[]>()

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
  /** What the agent does before it answers, one after the other. */
  steps?: { label: string; detail?: string; status?: 'done' | 'failed' }[]
  /** The name of a customer the reply asks to delete. */
  deletes?: string
  /** The run fails after `text` with this reason. */
  error?: string
}

const create = /\b(?:create|add|new)\s+(?:a\s+)?(?:new\s+)?customer\b(?:\s+(?:called|named))?\s*(.*)$/i

/** Who is on hold, read from the tables, so the answer is true for the data on screen. */
function onHold({ customers, orders }: Pick<Tables, 'customers' | 'orders'>): Reply {
  const held = customers.filter((customer) => customer.status === 'onHold')
  const names = held.slice(0, 3).map((customer) => `**${customer.name}**`)
  const rest = held.length - names.length
  const last = orders.filter((order) => held.some((customer) => customer.id === order.customerId)).slice(-3).map((order) => order.number)
  return {
    text: held.length === 0
      ? 'No customer is on hold.'
      : `${names.join(', ')}${rest > 0 ? ` and ${rest} more are` : held.length === 1 ? ' is' : ' are'} on hold. The billing service did not answer, so the open amounts are missing. [Open the customers on hold](/ui/blocks/AgentDock?status=on-hold).`,
    steps: [
      { label: 'Searched customers for "on hold"', detail: `${held.length} found` },
      { label: 'Asked billing for the open amounts', detail: 'No answer after 10 s', status: 'failed' },
      { label: 'Read their last orders', detail: last.join(', ') || 'None' },
    ],
  }
}

/** The canned answer to a user message; `tables` are what it looks things up in. */
export function replyTo(text: string, tables: Pick<Tables, 'customers' | 'orders'> = { customers: [], orders: [] }): Reply {
  const creating = create.exec(text.trim())
  if (creating) {
    const name = (creating[1] ?? '').replace(/["'.!?]/g, '').trim() || 'Globex'
    return {
      text: `Let's create ${name}. I'll search for it first so we don't add it twice.`,
      plan: {
        goal: `Create the customer ${name}`,
        steps: [
          { kind: 'navigate', path: demoPath, say: 'Opening the customer list' },
          { kind: 'fill', target: { field: 'search' }, value: name, say: `Searching for ${name}` },
          { kind: 'pause', target: { action: 'filter' }, say: `No ${name} yet. Narrow the list with the filter if you like, then press Go.` },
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
          { kind: 'navigate', path: demoPath },
          { kind: 'spotlight', target: { action: 'filter' }, say: 'This opens the fields you can filter by.' },
          { kind: 'spotlight', target: { selector: '[data-facet]' }, say: 'Each active filter is a chip: click it to change or remove it.' },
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
  if (deleting) return { text: 'This deletes the customer for everyone. Check it first.', deletes: (deleting[1] ?? '').replace(/["'.!?]/g, '').trim() }
  if (/\bon hold\b/i.test(text)) return onHold(tables)
  if (/\bfail/i.test(text)) return { text: 'There are **three** open orders', error: 'The model did not answer in time.' }
  return { text: 'I can\n\n- create a customer: "create a customer Globex"\n- show you **where the filter is**: "where is the filter"\n- switch the theme: "dark mode"' }
}

/** The steps as they stand after `ended` of them; the next one runs. */
function stepsAfter(steps: NonNullable<Reply['steps']>, ended: number): AgentStep[] {
  return steps.slice(0, ended + 1).map((step, index) => (index < ended ? { id: String(index), label: step.label, status: step.status ?? 'done', detail: step.detail } : { id: String(index), label: step.label, status: 'running' }))
}

/** Stores the delete under the message and says what the user approves. */
function askToDelete(store: Store, id: string, name: string): Partial<Message> {
  const customer = store.tables.customers.find(row => row.name.toLowerCase() === name.toLowerCase())
  if (!customer) return { text: `There is no customer called "${name}".` }
  storedWrites.set(id, [{ call: 'deleteCustomer', parameters: { id: customer.id } }])
  const details = [{ label: 'Name', value: customer.name }, { label: 'Email', value: customer.email }, { label: 'Number', value: customer.id }]
  return { approval: { status: 'pending', writes: [{ title: `Delete customer ${customer.name}`, details, danger: true }] } }
}

function insertReply(store: Store, reply: Reply, id = uuidv7()): void {
  if (reply.plan) plans.set(id, reply.plan)
  const asks = reply.deletes === undefined ? {} : askToDelete(store, id, reply.deletes)
  store.insert('conversation', { id, role: 'agent', text: reply.text, createdAt: new Date().toISOString(), ...(reply.error === undefined ? {} : { error: reply.error }), ...asks })
}

/** One exchange with a plan, inserted once, so the dock shows a conversation on load. */
export function seedExchange(store: Store): void {
  const text = 'create a customer Globex'
  if (store.tables.conversation.some(message => message.id === 'demo-user-1')) return
  store.insert('conversation', { id: 'demo-user-1', role: 'user', text, createdAt: new Date(Date.now() - 60_000).toISOString() })
  insertReply(store, replyTo(text), 'demo-agent-1')
}

/** Answers every user message that arrives after the start; returns the stop function, which says whether it ended a run it had begun. */
export function startFakeAgent(store: Store, options: { delay?: number; interval?: number } = {}): () => boolean {
  const working = new Map<string, AgentStep[]>()
  const later = (run: () => void): void => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      run()
    }, options.delay ?? 600)
    timers.add(timer)
  }
  /** A run with steps: one message that streams, a step at a time, then the text. */
  function work(reply: Reply, steps: NonNullable<Reply['steps']>, id = uuidv7(), ended = 0): void {
    const now = stepsAfter(steps, ended)
    if (ended === 0) store.insert('conversation', { id, role: 'agent', text: '', createdAt: new Date().toISOString(), streaming: true, steps: now })
    else store.update('conversation', id, ended < steps.length ? { steps: now } : { steps: now, text: reply.text, streaming: false })
    if (ended < steps.length) working.set(id, now)
    else working.delete(id)
    if (ended < steps.length) later(() => work(reply, steps, id, ended + 1))
  }
  const seen = new Set(store.tables.conversation.map(message => message.id))
  const timers = new Set<ReturnType<typeof setTimeout>>()
  // ponytail: polls the table; the store has no subscribe, add one if a second watcher appears.
  const poll = setInterval(() => {
    const fresh: Message[] = store.tables.conversation.filter(message => !seen.has(message.id))
    for (const message of fresh) {
      seen.add(message.id)
      if (message.role !== 'user') continue
      const reply = replyTo(message.text, store.tables)
      later(() => (reply.steps ? work(reply, reply.steps) : insertReply(store, reply)))
    }
  }, options.interval ?? 300)
  return () => {
    clearInterval(poll)
    for (const timer of timers) clearTimeout(timer)
    // As a server does when a run is cancelled: no step and no message stays open.
    for (const [id, steps] of working) store.update('conversation', id, { text: 'Stopped.', streaming: false, steps: steps.map(step => (step.status === 'running' ? { ...step, status: 'declined' } : step)) })
    return working.size > 0
  }
}
