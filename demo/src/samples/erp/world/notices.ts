// The news behind the bell. A row holds what happened and its facts; the sentence is made when it is read,
// in the language of whoever reads it. A view never sees the pieces.
import { language } from '../data/catalogue'
import type { Notice } from '../data/model'
import { messages } from '../messages'
import { wordsIn } from '../words'
import type { Context } from './calls'
import { nameOf, showPurchase, spoken, visitCalendar } from './rows'

export interface NoticeRow extends Notice {
  title: string
  body: string | null
  byName: string | null
  /** Its order still waits for a yes, and until when (`2027-01-19`) it can. */
  open: boolean
  due: string | null
}

export function tell(context: Context, news: Pick<Notice, 'what' | 'about' | 'kind' | 'route'>): void {
  context.insert('notices', { id: context.id(), by: null, order: null, ...news, createdAt: context.now(), readAt: null })
}

export function showNotice(context: Context): (notice: Notice) => NoticeRow {
  const { tables } = context
  const { say } = wordsIn((key, facts) => filled(messages[language.value], key, facts), language.value === 'de' ? 'de' : 'en-GB')
  const calendar = visitCalendar()
  return (notice) => {
    const order = tables.purchases.find(({ id }) => id === notice.order)
    const byName = notice.by === null ? null : nameOf(notice.by)
    const facts = { ...spoken(notice.about, calendar), ...(byName === null ? {} : { by: byName }) }
    const waits = order?.status === 'approval'
    // What was asked for has been answered since: the news says so, and leads to the order and no longer to the approvals.
    const answered = notice.what === 'asked' && order !== undefined && !waits
    const what = answered ? (order.status === 'returned' ? 'returned' : 'approved') : notice.what
    const { decideBy, decideWhy } = waits ? showPurchase(context)(order) : { decideBy: null, decideWhy: null }
    return {
      ...notice, ...(answered ? { route: `/purchasing/${order.id}` } : {}), title: say(`erp.notice.${what}.title`, facts), body: say(`erp.notice.${what}.body`, facts) || null,
      byName, open: waits, due: decideWhy === 'price' ? null : decideBy?.slice(0, 10) ?? null,
    }
  }
}

/** The text behind `erp.notice.asked.title` with its facts, as vue-i18n fills it on a page. */
function filled(texts: unknown, key: string, facts: Readonly<Record<string, unknown>> = {}): string {
  const text = key.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown> | undefined)?.[name], texts)
  return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (_, name: string) => String(facts[name] ?? '')) : ''
}
