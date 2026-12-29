// What people send with "Send feedback" and what becomes of it, until the application has a server: the
// record, its first rows, its fields and its calls, under the names the page and the form use. data.ts takes
// them in; the table for a server: https://govengers.github.io/ui/patterns/feedback-from-users.md
import { amount, anything, nonEmpty, nullable, oneOf, optional, text } from './rules'
import { worldOf, type Filter } from './world'

const types = ['bug', 'idea', 'question'] as const
const severities = ['low', 'medium', 'high', 'critical'] as const
const statuses = ['new', 'planned', 'done', 'declined'] as const
export type FeedbackType = (typeof types)[number]
export type FeedbackSeverity = (typeof severities)[number]
export type FeedbackStatus = (typeof statuses)[number]
export interface StoredFeedback {
  id: string; type: FeedbackType; text: string; about: string | null; severity: FeedbackSeverity | null
  /** What came along: the page and the browser, the errors before it, a picture as a data URL. */
  environment: object | null; entries: object[]; screenshot: string | null
  /** What administrators add. `priority` is 3 high, 2 normal, 1 low, 0 none. */
  status: FeedbackStatus; priority: number; note: string; doneIn: string
  createdBy: string; createdAt: string; updatedAt: string
}
export interface Feedback extends StoredFeedback { createdByName: string; page: string | null }
export interface UpdateFeedback { status?: FeedbackStatus; priority?: number; note?: string; doneIn?: string }
export type FeedbackFilter = Filter<Feedback>

/** The tables this file needs: its own, and who wrote it. */
interface Tables { users: { id: string; name: string }[]; feedback: StoredFeedback[] }
const { call } = worldOf<Tables, { feedback: Feedback }>()

/** Three to begin with, from the first and the last of `users`. */
export function seedFeedback(now: number, users: readonly { id: string }[]): StoredFeedback[] {
  const ago = (hours: number): string => new Date(now - hours * 3_600_000).toISOString()
  const plain = { about: null, severity: null, environment: null, entries: [], screenshot: null, status: 'new' as const, priority: 0, note: '', doneIn: '' }
  const [first, last] = [users[0]!.id, users.at(-1)!.id]
  const { origin } = location
  return [
    {
      ...plain, id: 'feedback-3', type: 'bug', severity: 'medium', text: 'This morning the list of files was empty. I loaded the page again, and then they were all there.', createdBy: last, createdAt: ago(3), updatedAt: ago(3),
      environment: { url: `${origin}/`, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36', language: 'en-GB', timezone: 'Europe/Berlin', viewport: '1440x820', screen: '1920x1080', pixelRatio: 1, colorScheme: 'light', online: true, version: '0.1.0', at: ago(3) },
      entries: [{ kind: 'request', at: ago(3), method: 'GET', url: `${origin}/api/v1/files?limit=50`, status: 503, error: null, ms: 1840 }],
    },
    { ...plain, id: 'feedback-2', type: 'idea', text: 'Let me drop several files at once. On Fridays I have ten of them.', createdBy: last, createdAt: ago(29), updatedAt: ago(29) },
    { ...plain, id: 'feedback-1', type: 'question', text: 'Who can see what I upload?', status: 'done', note: 'Everybody who is signed in. Told them on the phone.', createdBy: first, createdAt: ago(75), updatedAt: ago(70) },
  ]
}

export const feedbackTable = {
  fields: {
    text: { type: 'text', search: true }, about: { type: 'text', search: true }, page: { type: 'text', search: true }, createdByName: { type: 'string', search: true },
    type: { type: 'enum', enum: types }, severity: { type: 'enum', enum: severities }, status: { type: 'enum', enum: statuses }, priority: 'int', createdAt: 'time', updatedAt: 'time',
  },
  sort: ['-createdAt'],
  cursor: true,
  show: ({ tables }: { tables: Tables }) => (row: StoredFeedback): Feedback => ({ ...row, createdByName: tables.users.find(({ id }) => id === row.createdBy)?.name ?? '', page: (row.environment as { url?: string } | null)?.url ?? null }),
  // A list has no use for the pictures: they come with the one that is open.
  item: ({ environment: _, entries: __, screenshot: ___, ...row }: Feedback) => row,
} as const

export const feedbackCalls = {
  createFeedback: call({
    body: { type: oneOf(types), text: nonEmpty, severity: optional(nullable(oneOf(severities))), environment: optional(anything<object | null>()), entries: optional(anything<object[]>()), screenshot: optional(anything<string | null>()), about: optional(text) },
    run(context, _: object, { severity = null, environment = null, entries = [], screenshot = null, about = null, ...said }) {
      const createdAt = context.now()
      const { id } = context.insert('feedback', { id: context.id(), ...said, about, severity, environment, entries, screenshot, status: 'new', priority: 0, note: '', doneIn: '', createdBy: context.user, createdAt, updatedAt: createdAt })
      return { id, createdAt }
    },
  }),
  updateFeedback: call({
    upserts: 'feedback', body: { status: optional(oneOf(statuses)), priority: optional(amount), note: optional(text), doneIn: optional(text) },
    run(context, { id }: { id: string }, body) {
      const { status, doneIn } = { ...context.get('feedback', id), ...body }
      context.update('feedback', id, { ...body, doneIn: status === 'done' ? doneIn : '', updatedAt: context.now() })
      return context.shown('feedback', id)
    },
  }),
}
