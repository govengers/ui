// Amounts, times and people in the visitor's language. One place, so that a time looks the same everywhere.
import { useI18n } from 'vue-i18n'
import { formatCurrency, formatDateTime, formatNumber, formatPercent, formatSpan } from '../../../../../ui/format'
import { useNow } from '../../../../../ui/now'
import type { Cents, Id, Moment } from '../model'
import { nameOf } from '../rules/runs'
import { addDays, day, hour, minute, startOfDay } from '../rules/time'
import { useStore } from '../store'

export function useWords() {
  const { t, locale } = useI18n()
  const { state } = useStore()
  /** Changes with every full minute: whatever says "in 18 min" reads it. */
  const now = useNow()

  const time = (at: Moment): string => formatDateTime(new Date(at), locale.value, { hour: '2-digit', minute: '2-digit' })
  const date = (at: Moment): string => formatDateTime(new Date(at), locale.value, { day: 'numeric', month: 'short' })
  const inDays = (at: Moment): number => Math.round((startOfDay(at) - startOfDay(now.value.getTime())) / day)
  /** "09:04", "yesterday, 17:31", "12 Nov, 11:08". */
  function when(at: Moment): string {
    const days = inDays(at)
    if (days === 0) return time(at)
    if (days === -1) return t('agents.time.yesterday', { time: time(at) })
    if (days === 1) return t('agents.time.tomorrow', { time: time(at) })
    return `${date(at)}, ${time(at)}`
  }
  /** Until when something is needed: minutes in the last hour, the time today, else the day. */
  function due(at: Moment): string {
    const left = at - now.value.getTime()
    if (left <= -minute) return t('agents.time.late', { time: span(-left) })
    if (left < hour) return t('agents.time.in', { time: span(Math.max(minute, left)) })
    const days = inDays(at)
    return days === 0 ? time(at) : days === 1 ? t('agents.time.tomorrow', { time: time(at) }) : date(at)
  }
  /** "18 min", "3 h 05 min", "10 h". */
  function span(milliseconds: number): string {
    const minutes = Math.round(milliseconds / minute)
    if (minutes < 60) return t('agents.time.minutes', { n: minutes })
    if (minutes < 24 * 60 && minutes % 60 === 0) return t('agents.time.fullHours', { h: minutes / 60 })
    if (minutes < 24 * 60) return t('agents.time.hours', { h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, '0') })
    return t('agents.time.days', { n: Math.round(minutes / 60 / 24) }, Math.round(minutes / 60 / 24))
  }
  /** How long a step took, as the pieces write it, with tenths where they count: "8.4s", "42s", "4m 12s", "33m"; from an hour on in full minutes, "2h 40m". */
  const took = (seconds: number): string => (seconds < 10 ? `${formatNumber(seconds, locale.value, { maximumFractionDigits: 1 })}s` : formatSpan(seconds < 3600 ? seconds : Math.round(seconds / 60) * 60).replace(/ 00[ms]$/, ''))

  /** How long a run took or takes so far, in full minutes: "24m", "3h 44m"; one that was over before its first minute in seconds, "18s". */
  const lasted = (milliseconds: number): string => (milliseconds > 0 && milliseconds < minute ? took(Math.round(milliseconds / 1000)) : took(Math.max(1, Math.round(milliseconds / minute)) * 60))

  return {
    now, took, lasted, time, date, when, due, span,
    /** Less than an hour is left, or it is over. */
    isUrgent: (at: Moment): boolean => at - now.value.getTime() < hour,
    /** "October", for a sentence. */
    monthName: (at: Moment): string => formatDateTime(new Date(at), locale.value, { month: 'long' }),
    /** "19 November", "Thursday" left out: for a sentence. */
    longDay: (at: Moment): string => formatDateTime(new Date(at), locale.value, { day: 'numeric', month: 'long' }),
    longDate: (at: Moment): string => formatDateTime(new Date(at), locale.value, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    /** "16 – 22 November": both days are part of it. */
    dates: (from: Moment, to: Moment): string => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long' }).formatRange(from, to),
    tomorrow: () => addDays(startOfDay(now.value.getTime()), 1),
    euro: (cents: Cents): string => formatCurrency(cents / 100, locale.value, 'EUR'),
    /** What a step cost; nothing for a tool. `fine`: to a hundredth of a cent, so that the steps of a small run still add up (rules/trace.ts). */
    share: (cents: number, fine: boolean): string => (cents === 0 ? '' : fine ? formatCurrency(cents / 100, locale.value, 'EUR', { minimumFractionDigits: 4 }) : cents < 0.5 ? t('agents.time.underCent') : formatCurrency(cents / 100, locale.value, 'EUR')),
    /** A price with three decimals: €0.801 per litre. */
    price: (euros: number): string => formatCurrency(euros, locale.value, 'EUR', { minimumFractionDigits: 3 }),
    number: (value: number): string => formatNumber(value, locale.value),
    percent: (share: number, digits = 1): string => formatPercent(share, locale.value, digits),
    name: (id: Id | null): string => nameOf(state.value, id),
  }
}
