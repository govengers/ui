// What an Activity shows: its entries, how they fall into days, and how one becomes a sentence.
import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '../../Icon/icons'

export interface ActivityPerson {
  name: string
  src?: string | undefined
}

export interface ActivityChange {
  /** What was changed, when the sentence does not say it: "Delivery date". */
  field?: string | undefined
  /** Formatted for a reader. Without it something was set, without `to` it was taken away. */
  from?: string | undefined
  to?: string | undefined
}

export interface ActivityEntry {
  id: string
  /** ISO time; of a running one when it began. */
  at: string
  /** Nobody: the sentence stands alone. */
  by?: string | ActivityPerson | undefined
  /** The rest of the sentence after the name: "moved {object} to Friday". Where `{object}` stands, the object is named and linked. */
  what?: string | undefined
  object?: { label: string; to?: RouteLocationRaw | undefined; href?: string | undefined } | undefined
  changes?: readonly ActivityChange[] | undefined
  /** What somebody said, in full: a comment, the reason for what they did. */
  text?: string | undefined
  /** What came of it, in two or three words before the time: "164 passed". */
  result?: string | undefined
  /** What is behind it, folded under its label. */
  detail?: { label: string; text?: string | undefined } | undefined
  icon?: IconName | undefined
  tone?: 'success' | 'warning' | 'danger' | undefined
  /** Still going on: its mark turns and its time runs. */
  running?: boolean | undefined
}

export type ActivityOrder = 'oldest' | 'newest'

export interface ActivityDay {
  /** The day by the reader's clock, 2027-01-12. */
  key: string
  at: string
  entries: ActivityEntry[]
}

export const personOf = (by: ActivityEntry['by']): ActivityPerson | undefined => (typeof by === 'string' ? { name: by } : by)

/** By time, the oldest first; what has the same time keeps the order it came in. */
export function inOrder(entries: readonly ActivityEntry[]): ActivityEntry[] {
  return entries.map((entry) => ({ entry, time: Date.parse(entry.at) })).sort((a, b) => a.time - b.time).map(({ entry }) => entry)
}

const two = (value: number): string => String(value).padStart(2, '0')
export function dayOf(at: string | Date): string {
  const date = new Date(at)
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** Entries in the order they stand on the page, parted where the day changes. */
export function daysOf(entries: readonly ActivityEntry[]): ActivityDay[] {
  const days: ActivityDay[] = []
  for (const entry of entries) {
    const key = dayOf(entry.at)
    const last = days.at(-1)
    if (last?.key === key) last.entries.push(entry)
    else days.push({ key, at: entry.at, entries: [entry] })
  }
  return days
}

/** "Today", "Yesterday", "Monday, January 4"; the year only when it is another one. */
export function dayName(at: string, now: Date, locale: string, t: (key: string) => string): string {
  const day = dayOf(at)
  if (day === dayOf(now)) return t('ui.today')
  if (day === dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return t('ui.yesterday')
  const date = new Date(at)
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).format(date)
}

/** The words before and after the object; without a place for it the object comes last. */
export function around(what: string): [before: string, after: string] {
  const at = what.indexOf('{object}')
  return at < 0 ? [`${what} `, ''] : [what.slice(0, at), what.slice(at + '{object}'.length)]
}

/** The entry as one line of plain text, for a screen reader that hears it arrive. */
export function sentence(entry: ActivityEntry): string {
  const [before, after] = around(entry.what ?? '')
  const said = entry.what === undefined ? '' : entry.object ? `${before}${entry.object.label}${after}` : entry.what
  return [[personOf(entry.by)?.name, said].filter(Boolean).join(' ').trim(), entry.text].filter(Boolean).join(': ')
}
