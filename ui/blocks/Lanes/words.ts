// words: every date, length, state and consequence as Lanes says it, on the card at the pointer, in the
// table and to a screen reader, so that all three say the same.
import { useI18n } from 'vue-i18n'
import { clockOptions, elapsedText, type Axis } from './axis'
import type { LaneRow, Shown } from './lanes'
import type { Conflict, Placed, Shift } from './rules'
import { dayStart, minute, momentOf, type Calendar } from './time'
import type { IconName } from '../../Icon/icons'

export const stateIcon: Record<string, IconName | undefined> = { paused: 'pause', waiting: 'hand', failed: 'circle-exclamation-point', skipped: 'ban' }

/** Who is meant by an id, and what is known of it. */
interface Named { nameOf: (id: string, beside?: string) => string; itemOf: (id: string) => Shown | undefined }
type Dated = Pick<Placed, 'start' | 'end' | 'mark' | 'days' | 'early'>

/** `until`: the end of what is there; the axis of a measured run goes on a little behind it. */
export function useLaneWords(axis: () => Axis, calendar: () => Calendar, worked: () => boolean, until: () => number) {
  const { t, locale } = useI18n()
  const formats = new Map<string, Intl.DateTimeFormat>()
  const format = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
    const key = locale.value + JSON.stringify(options)
    if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(locale.value, options))
    return formats.get(key)!
  }
  const list = (names: readonly string[]): string => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names)
  const day = { weekday: 'short', day: 'numeric', month: 'short' } as const
  /** "09:42": the same wherever it stands. */
  const clock = (moment: number, withDay = false): string => format({ ...(withDay ? day : {}), ...clockOptions(locale.value) }).format(moment)

  /** The one day all of it lies on: it stands over the times and is not said again with each of them. */
  const oneDay = (): number | undefined => {
    const { scale, from, to } = axis()
    return scale === 'hours' && dayStart(from) === dayStart(to - 1) ? dayStart(from) : undefined
  }
  /** "Mon 22 Feb to Fri 19 Mar", "Thu 19 Nov, 09:30 to 10:04", in the plan of that day "09:30 to 10:04", "1m 12s to 5m 24s". `whole`: with the day in any case. */
  function dates({ start, end, mark, days, early }: Dated, whole = false): string {
    const { scale, from } = axis()
    if (scale === 'elapsed') return mark ? elapsedText(start - from, locale.value) : t('ui.lanesFromTo', { from: elapsedText(start - from, locale.value), to: elapsedText(end - from, locale.value) })
    // The last day that belongs to it, not the midnight after it.
    const last = days && !early ? end - 1 : end
    if (days) return dayStart(start) === dayStart(last) || mark ? format(day).format(last) : t('ui.lanesFromTo', { from: format(day).format(start), to: format(day).format(last) })
    const known = whole ? undefined : oneDay()
    const said = (moment: number, before?: number): string => clock(moment, ![known, before].includes(dayStart(moment)))
    return mark ? said(last) : t('ui.lanesFromTo', { from: said(start), to: said(last, dayStart(start)) })
  }
  /** All of the time that is shown: the day, when it is one. */
  function range(): string {
    const { scale, from } = axis()
    const to = scale === 'elapsed' ? until() : axis().to
    const only = oneDay()
    return only === undefined ? dates({ start: from, end: to, mark: false, days: scale !== 'hours' && scale !== 'elapsed' }, true) : format({ weekday: 'long', day: 'numeric', month: 'long' }).format(only)
  }
  /** One end of it, short: "22 Feb", "09:30". */
  const short = (moment: number, days: boolean, asEnd = false): string => (axis().scale === 'elapsed'
    ? elapsedText(moment - axis().from, locale.value)
    : days ? format({ day: 'numeric', month: 'short' }).format(asEnd ? moment - 1 : moment) : clock(moment, axis().scale !== 'hours'))

  /** "Closed for repair: 09:30 to 11:00", each that lies in the time that is shown, the first one first; one without a label is said by the page. */
  const aways = (row: LaneRow): string[] => (row.away ?? []).filter((away) => away.label).map((away) => ({ label: away.label, start: momentOf(away.start), end: momentOf(away.end, true), days: axis().scale !== 'hours', mark: false }))
    .filter((away) => away.end > axis().from && away.start < axis().to).sort((one, other) => one.start - other.start).map((away) => `${away.label}: ${dates(away)}`)

  const dayCount = (n: number): string => (worked() ? t('ui.lanesWorkDays', { n }, n) : t('ui.lanesDays', { n }, n))
  /** "20 working days", "34m". */
  const length = (item: Dated): string => (item.mark ? '' : item.days ? dayCount(calendar().count(item.start, item.end)) : span(item.end - item.start))
  /** By the clock in full minutes, as its two ends are said; only what takes less than one has seconds. */
  const span = (ms: number): string => elapsedText(axis().scale !== 'elapsed' && ms >= minute ? Math.round(ms / minute) * minute : ms, locale.value)

  const state = ({ item }: Pick<Shown, 'item'>): string => {
    if (item.fixed && !item.state) return t('ui.lanesFixed')
    return { planned: t('ui.lanesPlanned'), running: t('ui.running'), paused: t('ui.lanesPaused'), waiting: t('ui.lanesWaiting'), done: t('ui.lanesDone'), failed: t('ui.failed'), skipped: t('ui.lanesSkipped') }[item.state ?? 'planned']
  }
  /** "Test lab begins 5 working days before Pre-scan has ended"; for a date that will not move "Inspection cannot wait: Walls ends 2 working days too late". */
  const conflict = ({ id, after, by, days }: Conflict, { nameOf, itemOf }: Named): string =>
    t(itemOf(id)?.item.fixed ? 'ui.lanesConflictFixed' : 'ui.lanesConflict', { name: nameOf(id), by: days === undefined ? span(by) : dayCount(days), after: nameOf(after, id) })

  /** "Paint and Install the oven move too"; what goes out of the time that is shown takes its new date with it. */
  function follows(pushed: readonly Shift[], named: Named, beside: string): string {
    const names = pushed.slice(0, 3).map(({ id, start }) => (start < axis().to ? named.nameOf(id, beside) : `${named.nameOf(id, beside)} (${short(start, named.itemOf(id)?.days ?? false)})`))
    return t('ui.lanesMovesToo', { names: list([...names, ...(pushed.length > 3 ? [t('ui.andMore', { n: pushed.length - 3 })] : [])]), n: pushed.length }, pushed.length)
  }
  /** "5 working days to spare before Inspection"; nothing when it is too late already, or nothing fixed comes after it. */
  function spare(room: { ms: number; days?: number } | undefined, before: string | undefined): string {
    if (!room || before === undefined) return ''
    const none = room.days === undefined ? room.ms < minute : room.days === 0
    return none ? t('ui.lanesNoSpare', { name: before }) : t('ui.lanesSpare', { by: room.days === undefined ? span(room.ms) : dayCount(room.days), name: before })
  }
  /** "5 working days to spare", in the row of what it is about; nothing when nothing is left. */
  const margin = (room: { ms: number; days?: number } | undefined): string => (!room || (room.days ?? Math.floor(room.ms / minute)) === 0 ? '' : t('ui.lanesMargin', { by: room.days === undefined ? span(room.ms) : dayCount(room.days) }))

  /** The same in a column: "5 days", "-2 days", "1h 30m". */
  const slack = (left: number, days: boolean): string => (days ? new Intl.NumberFormat(locale.value, { style: 'unit', unit: 'day' }).format(left) : `${left < 0 ? '-' : ''}${span(Math.abs(left))}`)

  return { clock, dates, range, aways, follows, spare, margin, slack, short, length, span, dayCount, state, conflict, list, locale, t }
}
export type LaneWords = ReturnType<typeof useLaneWords>
