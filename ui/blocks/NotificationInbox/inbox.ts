// What the inbox shows and says: which rows wait for the person, how the others stand by day, and the
// number on the bell. No Vue in here.
import { dayOf, daysBetween, formatDay } from '../../dates'
import { dueIn } from '../../due'
import { formatAge, formatDate, formatDateTime, formatTime } from '../../format'
import type { IconName } from '../../Icon/icons'

/** A notification as the block reads it; a project's row may carry more. */
export interface NotificationLike {
  id: string
  /** The whole message in one line: "Mia Brandt asks for your approval". */
  title: string
  body?: string | null | undefined
  /** Where it leads; none for a notice without a target. */
  route?: string | null | undefined
  /** ISO time. */
  createdAt: string
  /** ISO time it was read, null while unread. */
  readAt: string | null
}

/** What a row shows beside its words. */
export interface NotificationSigns {
  /** Who did it: their face stands at the start. */
  by?: { name: string; src?: string | undefined; kind?: 'person' | 'company' | 'agent' | undefined } | undefined
  /** What it is about, where nobody did it. */
  icon?: IconName | undefined
  /** Something went wrong: the sign takes the colour of failure. */
  failed?: boolean | undefined
  /** Until when, for one that waits: `2027-01-15` or an ISO time. */
  due?: string | null | undefined
}

export interface InboxEntry<Item extends NotificationLike = NotificationLike> {
  item: Item
  unread: boolean
  signs?: NotificationSigns | undefined
}

export interface InboxSection<Item extends NotificationLike = NotificationLike> {
  key: string
  label: string
  /** The ones that wait for the person: on top until they are settled, read or not. */
  waits: boolean
  entries: InboxEntry<Item>[]
}

interface Words { locale: string; t: (key: string, values?: Record<string, unknown>) => string; at: Date }

/** Those that wait first, the others by day. The order in a section is the server's, newest first, but of two that wait the one due sooner stands above. */
export function sectionsOf<Item extends NotificationLike>(entries: readonly InboxEntry<Item>[], waits: (item: Item) => boolean, words: Words): InboxSection<Item>[] {
  const waiting = entries.filter(({ item }) => waits(item))
  const soonest = waiting.filter(({ signs }) => signs?.due).sort((a, b) => (a.signs!.due! < b.signs!.due! ? -1 : 1))
  const days = new Map<string, InboxEntry<Item>[]>()
  for (const entry of entries) {
    if (waits(entry.item)) continue
    const day = dayOf(new Date(entry.item.createdAt))
    days.set(day, [...(days.get(day) ?? []), entry])
  }
  return [
    ...(waiting.length > 0 ? [{ key: 'waits', label: words.t('ui.inboxNeeds'), waits: true, entries: waiting.map((entry) => (entry.signs?.due ? soonest.shift()! : entry)) }] : []),
    ...[...days].map(([day, list]) => ({ key: day, label: dayName(day, words), waits: false, entries: list })),
  ]
}

/** "Today", "Yesterday", "Monday, January 4"; the year only when it is another one. */
function dayName(day: string, { locale, t, at }: Words): string {
  const today = dayOf(at)
  const ago = daysBetween(day, today)
  if (ago === 0 || ago === 1) return t(ago === 0 ? 'ui.today' : 'ui.yesterday')
  return formatDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) })
}

/** The words at the end of the first line: until when, else how long ago, else the time of its day. */
export function whenOf(entry: InboxEntry, waits: boolean, { locale, t, at }: Words): { text: string; full: string; at: string; late: boolean } {
  const { item, signs } = entry
  const made = new Date(item.createdAt)
  if (waits && signs?.due) {
    const due = dueIn(signs.due, locale, at)
    return { text: t('ui.due', { when: due.text }), full: signs.due.length > 10 ? formatDateTime(signs.due, locale) : formatDate(signs.due, locale), at: signs.due, late: due.state === 'late' }
  }
  const minutes = Math.max(0, Math.floor((at.getTime() - made.getTime()) / 60_000))
  // Those that wait stand under no day, so "09:41" alone would not say which one.
  const text = minutes < 60 ? new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' }).format(-minutes, minutes === 0 ? 'second' : 'minute')
    : waits && dayOf(made) !== dayOf(at) ? formatAge(made, locale, at) : formatTime(made, locale)
  return { text, full: formatDateTime(made, locale), at: item.createdAt, late: false }
}

/** "99+": a number of three figures says no more, and does not fit on a bell. */
export function short(n: number, exact = true): string {
  return n > 99 ? '99+' : exact ? String(n) : `${n}+`
}
