// words: every date, length, state and consequence as Lanes says it, on the card at the pointer, in the
// table and to a screen reader, so that all three say the same.
import { useI18n } from 'vue-i18n'
import { elapsedText, type Axis } from './axis'
import type { Shown } from './lanes'
import type { Conflict, Placed } from './rules'
import { dayStart, hour, minute, type Calendar } from './time'
import type { IconName } from '../../Icon/icons'

export const stateIcon: Record<string, IconName | undefined> = { waiting: 'hand', failed: 'circle-exclamation-point', skipped: 'ban' }

type Dated = Pick<Placed, 'start' | 'end' | 'mark' | 'days'>

export function useLaneWords(axis: () => Axis, calendar: () => Calendar, worked: () => boolean) {
  const { t, locale } = useI18n()
  const formats = new Map<string, Intl.DateTimeFormat>()
  const format = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
    const key = locale.value + JSON.stringify(options)
    if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(locale.value, options))
    return formats.get(key)!
  }
  const list = (names: readonly string[]): string => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names)
  const day = { weekday: 'short', day: 'numeric', month: 'short' } as const
  const time = { hour: 'numeric', minute: '2-digit' } as const

  /** "Mon 22 Feb to Fri 19 Mar", "Thu 19 Nov, 09:30 to 10:04", "1m 12s to 5m 24s". */
  function dates({ start, end, mark, days }: Dated): string {
    const { scale, from } = axis()
    if (scale === 'elapsed') return mark ? elapsedText(start - from, locale.value) : t('ui.lanesFromTo', { from: elapsedText(start - from, locale.value), to: elapsedText(end - from, locale.value) })
    // The last day that belongs to it, not the midnight after it.
    const last = days ? end - 1 : end
    if (mark || (days && dayStart(start) === dayStart(last))) return format(days ? day : { ...day, ...time }).format(last)
    if (days) return t('ui.lanesFromTo', { from: format(day).format(start), to: format(day).format(last) })
    const same = dayStart(start) === dayStart(last)
    return t('ui.lanesFromTo', { from: format({ ...day, ...time }).format(start), to: format(same ? time : { ...day, ...time }).format(last) })
  }
  /** One end of it, short: "22 Feb", "09:30". */
  const short = (moment: number, days: boolean, asEnd = false): string => (axis().scale === 'elapsed'
    ? elapsedText(moment - axis().from, locale.value)
    : days ? format({ day: 'numeric', month: 'short' }).format(asEnd ? moment - 1 : moment) : format(axis().scale === 'hours' ? time : { ...day, ...time }).format(moment))

  const dayCount = (n: number): string => (worked() ? t('ui.lanesWorkDays', { n }, n) : t('ui.lanesDays', { n }, n))
  /** "20 working days", "34m". */
  const length = (item: Dated): string => (item.mark ? '' : item.days ? dayCount(calendar().count(item.start, item.end)) : span(item.end - item.start))
  const span = (ms: number): string => elapsedText(axis().scale === 'elapsed' ? ms : Math.max(ms, 0) >= hour ? Math.round(ms / minute) * minute : ms, locale.value)

  const state = ({ item }: Pick<Shown, 'item'>): string => {
    if (item.fixed && !item.state) return t('ui.lanesFixed')
    return { planned: t('ui.lanesPlanned'), running: t('ui.running'), waiting: t('ui.lanesWaiting'), done: t('ui.lanesDone'), failed: t('ui.failed'), skipped: t('ui.lanesSkipped') }[item.state ?? 'planned']
  }
  /** "Test lab begins 5 working days before Pre-scan has ended". */
  const conflict = ({ id, after, by, days }: Conflict, nameOf: (id: string, beside?: string) => string): string => t('ui.lanesConflict', { name: nameOf(id), by: days === undefined ? span(by) : dayCount(days), after: nameOf(after, id) })

  return { dates, short, length, span, dayCount, state, conflict, list, locale, t }
}
export type LaneWords = ReturnType<typeof useLaneWords>
