// The news behind the bell. A row holds what happened and its facts; the sentence is made when it is read,
// in the language of whoever reads it. A view never sees the pieces.
import type { Notice } from '../data/model'
import { messages } from '../messages'
import { wordsIn } from '../words'
import type { Context } from './calls'
import { nameOf, showPurchase, spoken, visitCalendar } from './rows'

export interface NoticeRow extends Notice {
  title: string
  body: string | null
  byName: string | null
  /** Its order still waits for a yes, and the last day (`2027-01-19`) that one helps in time. */
  open: boolean
  due: string | null
}

export function tell(context: Context, news: Pick<Notice, 'what' | 'about' | 'kind' | 'route'>): void {
  context.insert('notices', { id: context.id(), by: null, order: null, ...news, createdAt: context.now(), readAt: null })
}

export function showNotice(context: Context): (notice: Notice) => NoticeRow {
  const { tables, user } = context
  const language = tables.people.find(({ id }) => id === user)?.language ?? 'en'
  const { say } = wordsIn((key, facts) => filled(messages[language], key, facts), language === 'de' ? 'de' : 'en-GB')
  const calendar = visitCalendar()
  return (notice) => {
    const order = tables.purchases.find(({ id }) => id === notice.order)
    const byName = notice.by === null ? null : nameOf(notice.by)
    const facts = { ...spoken(notice.about, calendar), ...(byName === null ? {} : { by: byName }) }
    const waits = order?.status === 'approval'
    return {
      ...notice, title: say(`erp.notice.${notice.what}.title`, facts), body: say(`erp.notice.${notice.what}.body`, facts) || null,
      byName, open: waits, due: waits ? showPurchase(context)(order).approveBy?.slice(0, 10) ?? null : null,
    }
  }
}

/** The text behind `erp.notice.asked.title` with its facts, as vue-i18n fills it on a page. */
function filled(texts: unknown, key: string, facts: Readonly<Record<string, unknown>> = {}): string {
  const text = key.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown> | undefined)?.[name], texts)
  return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (_, name: string) => String(facts[name] ?? '')) : ''
}
