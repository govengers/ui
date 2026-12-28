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
  /** ISO time; of a running one when it began. A day alone, `2027-01-12`, where no time is known: a booking, a letter. */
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
  /** Before which of them the line of the last visit stands; their number, when it stands after the last. */
  visit?: number | undefined
}

export const personOf = (by: ActivityEntry['by']): ActivityPerson | undefined => (typeof by === 'string' ? { name: by } : by)

/** Those that go on what the same person did just before them, on the same day: their name is no news. */
export function againOf(day: ActivityDay): ReadonlySet<string> {
  return new Set(day.entries.filter((entry, index) => {
    const [name, before] = [entry, day.entries[index - 1]].map((each) => personOf(each?.by)?.name)
    return entry.text === undefined && name !== undefined && name === before
  }).map(({ id }) => id))
}

/** Only a day is known: no time is made up for it. */
export const isDay = (at: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(at)
/** As a moment by the reader's clock; a day alone begins at midnight, theirs. */
const momentOf = (at: string): Date => new Date(isDay(at) ? `${at}T00:00` : at)

/** By time, the oldest first; what has the same time keeps the order it came in. */
export function inOrder(entries: readonly ActivityEntry[]): ActivityEntry[] {
  return entries.map((entry) => ({ entry, time: momentOf(entry.at).getTime() })).sort((a, b) => a.time - b.time).map(({ entry }) => entry)
}

const two = (value: number): string => String(value).padStart(2, '0')
export function dayOf(at: string | Date): string {
  const date = typeof at === 'string' ? momentOf(at) : at
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** How many are newer than the last visit; none without one. */
export function newSince(sorted: readonly ActivityEntry[], seen: string | undefined): number {
  const since = seen === undefined ? NaN : momentOf(seen).getTime()
  return sorted.filter(({ at }) => momentOf(at).getTime() > since).length
}

/**
 * Entries in the order they stand on the page, parted where the day changes. `visit` is the entry before
 * which the line of the last visit stands; where a day begins with it, the line ends the day before.
 */
export function daysOf(entries: readonly ActivityEntry[], visit?: string): ActivityDay[] {
  const days: ActivityDay[] = []
  for (const entry of entries) {
    const key = dayOf(entry.at)
    const last = days.at(-1)
    if (entry.id === visit && last) last.visit = last.entries.length
    if (last?.key === key) last.entries.push(entry)
    else days.push({ key, at: entry.at, entries: [entry], visit: entry.id === visit && !last ? 0 : undefined })
  }
  return days
}

/** "Today", "Yesterday", "Monday, January 4"; the year only when it is another one. */
export function dayName(at: string, now: Date, locale: string, t: (key: string) => string): string {
  const day = dayOf(at)
  if (day === dayOf(now)) return t('ui.today')
  if (day === dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return t('ui.yesterday')
  const date = momentOf(at)
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).format(date)
}

/** The words before and after the object; without a place for it the object comes last. */
export function around(what: string): [before: string, after: string] {
  const at = what.indexOf('{object}')
  return at < 0 ? [`${what} `, ''] : [what.slice(0, at), what.slice(at + '{object}'.length)]
}

/** The entry as one line of plain text, with what it is now and what came of it, for a screen reader that hears it arrive. */
export function sentence(entry: ActivityEntry, t: (key: string) => string): string {
  const [before, after] = around(entry.what ?? '')
  const said = entry.what === undefined ? '' : entry.object ? `${before}${entry.object.label}${after}` : entry.what
  const facts = [...(entry.changes ?? []).map(({ field, from, to }) => [field, ...(to === undefined && from !== undefined ? [t('ui.changeGone'), from] : [to])].filter(Boolean).join(' ')), entry.result].filter(Boolean)
  return [[[personOf(entry.by)?.name, said].filter(Boolean).join(' ').trim(), ...facts].filter(Boolean).join(', '), entry.text].filter(Boolean).join(': ')
}
