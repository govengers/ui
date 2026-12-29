// What the people of the roastery sent from their account menu, and what became of it. Each report is
// there for a case the log has to stand: with a picture and without, from a phone, from an error, a
// question that carries nothing, a text of two paragraphs, a long name.

import type { FeedbackEntry, FeedbackEnvironment } from '../../../ui/blocks/FeedbackCapture/feedback'
import customersPhone from '../pictures/page-customers-phone.webp'
import customers from '../pictures/page-customers.webp'
import type { Feedback, FeedbackRow, Shown, Tables, User } from './data'
import { Refusal } from './query'
import { anything, count, nonEmpty, nullable, oneOf, optional, text, type Rule } from './rules'
import { worldOf, type Context as ContextOf } from './world'

type Context = ContextOf<Tables, Shown>
const { call } = worldOf<Tables, Shown>()

export const feedbackTypes = ['bug', 'idea', 'question'] as const
export const feedbackSeverities = ['low', 'medium', 'high', 'critical'] as const
export const feedbackStatuses = ['new', 'planned', 'done', 'declined'] as const

const day = 86_400_000
const agents = {
  desk: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
  firefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
  phone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
}
const site = 'https://roastery.example'

/** So many days ago, by which of the people (0 is who is signed in), and the words. */
type Written = [daysAgo: number, by: number, text: string, more: Partial<Omit<FeedbackRow, 'environment' | 'entries'>> & { on?: keyof typeof agents; page?: string; version?: string; entries?: (at: string) => FeedbackEntry[] }]

const written: readonly Written[] = [
  [0.02, 4, 'Saving the address of Hotel Kranichhof does nothing. The button turns for a while, and then the old street is there again.', {
    type: 'bug', severity: 'high', on: 'desk', page: '/customers/cus-001?tab=%5Bredacted%5D', screenshot: customers,
    entries: (at) => [
      { kind: 'console', level: 'warn', at, text: 'The connection was gone for 4 s' },
      { kind: 'request', at, method: 'PATCH', url: `${site}/api/v1/customers/cus-001`, status: 500, error: null, ms: 412 },
      { kind: 'console', level: 'error', at, text: 'Saving the customer failed {"status":500,"password":"[redacted]"}\nat save (CustomerForm.vue:48)\nat submit (submit.ts:97)' },
    ],
  }],
  [0.15, 7, 'Can I send an order a second time when the parcel was lost, or do I have to write a new one?', { type: 'question' }],
  [0.9, 5, 'I would like to see in the list which customers have a rental machine, without opening each of them.\n\nOn Mondays I call all of them because of the cleaning tablets. That is about forty calls, and for every second one I have to go into the record first, look at the tags, go back, and then I have lost the place where I was. A small sign beside the name would be enough, or a filter that I can keep. If it can be a filter, then please also for “early delivery”, because Jonas does the same on Thursdays.', { type: 'idea' }],
  [1.4, 3, 'The invoice of Fern & Fallow has German VAT on it, although they are in Bristol.', {
    type: 'bug', severity: 'critical', about: 'Invoice preview, SO-10388', on: 'mac', page: '/customers/cus-008',
  }],
  [2.2, 6, 'Since this morning the printer gives two labels for every parcel.', {
    type: 'bug', severity: 'medium', on: 'firefox', page: '/orders?tab=%5Bredacted%5D',
    entries: (at) => [{ kind: 'request', at, method: 'POST', url: `${site}/api/v1/labels`, status: null, error: 'NetworkError when attempting to fetch resource.', ms: 30_004 }],
  }],
  [4.1, 2, 'On my phone the keyboard covers the note, so I write without seeing what I write.', {
    type: 'bug', severity: 'high', on: 'phone', page: '/customers/cus-017', screenshot: customersPhone, status: 'planned', priority: 3, note: 'Only on an iPhone, and only when the note is the last field. Jonas has one to try it on.', version: '2.4.0',
  }],
  [6.3, 3, 'Print the delivery notes of a whole day at once.', { type: 'idea', status: 'planned', priority: 1 }],
  [9.2, 4, 'Sorted by town, Örebro stands behind Zwolle.', { type: 'bug', severity: 'low', on: 'desk', page: '/customers?sort=%5Bredacted%5D', status: 'planned', priority: 2, version: '2.4.0' }],
  [12.4, 1, 'The search finds nothing when there is a space behind the name.', { type: 'bug', severity: 'medium', on: 'mac', page: '/customers', status: 'done', priority: 2, doneIn: '2.4.1', version: '2.4.0' }],
  [15.6, 7, 'A key that jumps into the search would save me a lot of time.', { type: 'idea', status: 'done', doneIn: '2.4.0' }],
  [17.1, 6, 'Play a sound when an order comes in.', { type: 'idea', status: 'declined', note: 'Four people in one room would all hear it. The bell in the top bar is meant for this.' }],
  [20.8, 5, 'Who may change the price list?', { type: 'question', status: 'done', note: 'Told her on the phone: Ada and Jonas.' }],
]

/** The same ones for the same moment. */
export function seedFeedback(users: readonly User[], now: number): FeedbackRow[] {
  return written.map(([daysAgo, by, words, { on, page, version = '2.4.1', entries, ...more }], index) => {
    const at = new Date(now - daysAgo * day).toISOString()
    const phone = on === 'phone'
    const environment: FeedbackEnvironment | null = on === undefined ? null : {
      url: `${site}${page ?? '/'}`, userAgent: agents[on], language: on === 'desk' ? 'de-DE' : 'en-GB', timezone: 'Europe/Berlin', viewport: phone ? '390x844' : '1440x820', screen: phone ? '390x844' : '1920x1080',
      pixelRatio: phone ? 3 : 1, colorScheme: 'light', online: true, version, at,
    }
    return {
      id: `fbk-${String(written.length - index).padStart(2, '0')}`, type: 'bug', text: words, about: null, severity: null, screenshot: null, status: 'new', priority: 0, note: '', doneIn: '',
      ...more, environment, entries: entries?.(at) ?? [], createdBy: users[by]!.id, createdAt: at, updatedAt: at,
    }
  })
}

/** They are read and worked through by administrators alone; sending one is open to everybody. */
function adminsOnly(context: Context): void {
  if (context.tables.users.find(({ id }) => id === context.user)?.role !== 'admin') throw new Refusal('forbidden')
}

/** The name of whoever sent it, and the page out of the environment. */
export function showFeedback(context: Context): (row: FeedbackRow) => Feedback {
  adminsOnly(context)
  const names = new Map(context.tables.users.map(({ id, name }) => [id, name]))
  return (row) => ({ ...row, createdByName: names.get(row.createdBy) ?? '', page: (row.environment as FeedbackEnvironment | null)?.url ?? null })
}

/** 0 to 3. */
const priority: Rule<number> = { problem: (value) => (value === 0 ? undefined : count.problem(value) ?? (Number(value) > 3 ? 'must be at most 3' : undefined)) }

export const feedbackCalls = {
  createFeedback: call({
    body: {
      type: oneOf(feedbackTypes), text: nonEmpty, severity: optional(nullable(oneOf(feedbackSeverities))),
      environment: optional(anything<object | null>()), entries: optional(anything<object[]>()), screenshot: optional(anything<string | null>()), about: optional(text),
    },
    run(context, _, { severity = null, environment = null, entries = [], screenshot = null, about = null, ...said }) {
      const createdAt = context.now()
      const { id } = context.insert('feedback', { id: context.id(), ...said, about, severity, environment, entries, screenshot, status: 'new', priority: 0, note: '', doneIn: '', createdBy: context.user, createdAt, updatedAt: createdAt })
      return { id, createdAt }
    },
  }),
  updateFeedback: call({
    body: { status: optional(oneOf(feedbackStatuses)), priority: optional(priority), note: optional(text), doneIn: optional(text) },
    run(context, { id }: { id: string }, body) {
      adminsOnly(context)
      const { status, doneIn } = { ...context.get('feedback', id), ...body }
      context.update('feedback', id, { ...body, doneIn: status === 'done' ? doneIn : '', updatedAt: context.now() })
      return context.shown('feedback', id)
    },
  }),
}
