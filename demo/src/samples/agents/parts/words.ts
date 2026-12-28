// Amounts, times and people in the visitor's language. One place, so that a time looks the same everywhere.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCurrency, formatDateTime, formatNumber, formatPercent } from '../../../../../ui/format'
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
  // A European company: 24 hours, and the day before the month.
  const tag = computed(() => (locale.value === 'en' ? 'en-GB' : locale.value))

  const time = (at: Moment): string => formatDateTime(new Date(at), tag.value, { hour: '2-digit', minute: '2-digit' })
  const date = (at: Moment): string => formatDateTime(new Date(at), tag.value, { day: 'numeric', month: 'short' })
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
  /** "18 min", "3 h 05 min". */
  function span(milliseconds: number): string {
    const minutes = Math.round(milliseconds / minute)
    if (minutes < 60) return t('agents.time.minutes', { n: minutes })
    if (minutes < 24 * 60) return t('agents.time.hours', { h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, '0') })
    return t('agents.time.days', { n: Math.round(minutes / 60 / 24) }, Math.round(minutes / 60 / 24))
  }

  return {
    tag, now, time, date, when, due, span,
    /** Less than an hour is left, or it is over. */
    isUrgent: (at: Moment): boolean => at - now.value.getTime() < hour,
    longDate: (at: Moment): string => formatDateTime(new Date(at), tag.value, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    tomorrow: () => addDays(startOfDay(now.value.getTime()), 1),
    euro: (cents: Cents): string => formatCurrency(cents / 100, tag.value, 'EUR'),
    /** A price with three decimals: €0.801 per litre. */
    price: (euros: number): string => formatCurrency(euros, tag.value, 'EUR', { minimumFractionDigits: 3 }),
    number: (value: number): string => formatNumber(value, tag.value),
    percent: (share: number, digits = 1): string => formatPercent(share, tag.value, digits),
    name: (id: Id | null): string => nameOf(state.value, id),
  }
}
