// How Lathwork says days, moments and changes, in the reader's language. Every view takes its words
// from here, so that "due today" is the same day everywhere.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDate, formatDateTime, formatNumber, formatTime } from '../../../../ui/format'
import { useNow } from '../../../../ui/now'
import { countWorkdays, dateOf, dayOf, mondayOf, type Day } from './days'
import { useDirectory, type Directory } from './directory'
import type { Change } from './model'
import type { Effort } from './rules/issues'
import { titled } from './parts/text'

export interface Words {
  /** "1 day", "2.5 days". */
  days(count: number): string
  /** The same behind "of" and "with", where German has another case: "54 von 70 Tagen". */
  ofDays(count: number): string
  /** The word alone, for a number that stands beside it: "days". `of`: the number stands behind "of". */
  unit(count: number, of?: boolean): string
  /** "today", "tomorrow", "Friday" in this week, else "8 Mar", with the year when it is another one. */
  day(day: Day): string
  /** The same, where it begins a line. */
  Day(day: Day): string
  /** The days of several issues, and how many of them nobody has estimated: "12 days, 1 not estimated". */
  effort(effort: Effort): string
  /** Always the date: "12 Feb". */
  date(day: Day): string
  /** "1 – 5 Mar". */
  span(start: Day, end: Day): string
  /** "08:05", "yesterday, 16:48", "Tuesday, 10:14", then "2 Feb, 15:41". */
  moment(at: string): string
  /** The same, where it begins a line. */
  Moment(at: string): string
  /** The same in short, for the end of a row: "08:05", "yesterday", "Tuesday", then the date. */
  since(at: string): string
  /** The whole date and time, for a tooltip. */
  exact(at: string): string
  weekday(day: Day): string
  /** The week that begins on this Monday, in a sentence: "this week", "next week", "in the week of 22 Feb". */
  week(monday: Day): string
  /** When something happens, in a sentence: "today", "tomorrow", "on Friday" in this week, "on 26 Feb". */
  on(day: Day): string
  /** "Tuesday 9 February": a day that is looked at. */
  full(day: Day): string
  /** "Tue 9": a day among days. */
  tick(day: Day): string
  /** "{2027-03-08}" in a text of the seed becomes a day. */
  filled(text: string): string
  /** A change as the end of a sentence that begins with a name: "moved it from To do to In progress". */
  change(change: Change): string
  today: ComputedRef<Day>
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** `directory` is for the shell, which provides it and so finds none above itself. */
export function useWords(directory: Directory = useDirectory()): Words {
  const { t, locale } = useI18n()
  const minute = useNow()
  const today = computed(() => dayOf(minute.value))
  const intl = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(locale.value, options)
  const relative = (offset: number): string => new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' }).format(offset, 'day')
  /** Calendar days from today to a day. */
  const distance = (day: Day): number => Math.round((dateOf(day).getTime() - dateOf(today.value).getTime()) / 86_400_000)
  const short = (day: Day): string => intl({ day: 'numeric', month: 'short', ...(day.slice(0, 4) === today.value.slice(0, 4) ? {} : { year: 'numeric' }) }).format(dateOf(day))

  function day(given: Day): string {
    const away = distance(given)
    if (Math.abs(away) <= 1) return relative(away)
    return away > 1 && away < 7 && countWorkdays(today.value, given) <= 3 ? intl({ weekday: 'long' }).format(dateOf(given)) : short(given)
  }
  const status = (value: string): string => t(`projects.marks.${value}`)
  const cycle = (number: number | null): string => (number === null ? t('projects.change.noCycle') : t('projects.cycleNumber', { number }))
  /** The form is chosen by a whole number: half a day is "0.5 days". */
  const form = (count: number): number => (count === 1 ? 1 : 2)
  const days = (count: number): string => t('projects.days', { n: formatNumber(count, locale.value) }, form(count))

  function change(change: Change): string {
    const say = (key: string, named: Record<string, unknown> = {}): string => t(`projects.change.${key}`, named)
    switch (change.what) {
      case 'accepted': return say('accepted', { name: directory.nameOf(change.to), days: days(change.estimate), cycle: cycle(change.cycle) })
      case 'status': return say('status', { from: status(change.from), to: status(change.to) })
      case 'review': return say('review', { name: directory.nameOf(change.to) })
      case 'assignee': return change.to === null ? say('assigneeNone') : say('assignee', { name: directory.nameOf(change.to) })
      case 'estimate': return change.to === null ? say('estimateNone') : say('estimate', { days: days(change.to) })
      case 'priority': return say('priority', { to: status(change.to) })
      case 'cycle': return change.from === null ? say('cycleInto', { to: cycle(change.to) }) : say('cycle', { from: cycle(change.from), to: cycle(change.to) })
      case 'week': return change.to === null ? say('weekNone') : say('week', { day: short(change.to) })
      case 'project': return change.to === null ? say('projectNone') : say('project', { name: directory.projectOf(change.to) })
      case 'due': return change.to === null ? say('dueNone') : say('due', { day: formatDate(dateOf(change.to), locale.value) })
      case 'title': return say('title', { from: change.from })
      case 'waits': return say('waits', { issue: change.issue })
      case 'unlinked': return say('unlinked', { issue: change.issue })
      case 'released': return say('released', { issue: change.issue })
      case 'task': return say(change.done ? 'taskDone' : 'taskOpen', { text: change.text })
      default: return say(change.what)
    }
  }

  function moment(at: string): string {
    const away = distance(dayOf(at))
    const time = formatTime(at, locale.value)
    if (away === 0) return time
    if (away === -1) return `${relative(-1)}, ${time}`
    return away > -7 ? `${intl({ weekday: 'long' }).format(new Date(at))}, ${time}` : `${short(dayOf(at))}, ${time}`
  }

  return {
    today, day, moment, change, days, date: short,
    effort: ({ days: sum, blank }) => [...(sum > 0 || blank === 0 ? [days(sum)] : []), ...(blank > 0 ? [t('projects.unestimated', { n: blank })] : [])].join(', '),
    ofDays: (count) => t('projects.ofDays', { n: formatNumber(count, locale.value) }, form(count)),
    unit: (count, of = false) => t(of ? 'projects.ofDaysAfter' : 'projects.daysAfter', form(count)),
    Day: (given) => capital(day(given)),
    // One thing in a line: neither its spaces nor its dash break.
    span: (start, end) => intl({ day: 'numeric', month: 'short' }).formatRange(dateOf(start), dateOf(end)).replace(/\s/g, '\u00a0').replace('–', '–\u2060'),
    Moment: (at) => capital(moment(at)),
    since(at) {
      const away = distance(dayOf(at))
      return away === 0 ? formatTime(at, locale.value) : away === -1 ? relative(-1) : away > -7 ? intl({ weekday: 'long' }).format(new Date(at)) : short(dayOf(at))
    },
    exact: (at) => formatDateTime(at, locale.value),
    on(given) {
      const away = distance(given)
      if (Math.abs(away) <= 1) return relative(away)
      return t('projects.on', { day: mondayOf(given) === mondayOf(today.value) ? intl({ weekday: 'long' }).format(dateOf(given)) : short(given) })
    },
    full: (given) => intl({ weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(given)),
    tick: (given) => `${intl({ weekday: 'short' }).format(dateOf(given))}\u00a0${intl({ day: 'numeric' }).format(dateOf(given))}`,
    week(monday) {
      const weeks = Math.round(distance(monday) / 7 - distance(mondayOf(today.value)) / 7)
      return weeks === 0 ? t('projects.thisWeek') : weeks === 1 ? t('projects.nextWeek') : t('projects.weekOf', { day: short(monday) })
    },
    weekday: (given) => intl({ weekday: 'long' }).format(dateOf(given)),
    filled: (text) => titled(text.replace(/\{(\d{4}-\d{2}-\d{2})\}/g, (_, given: Day) => short(given))),
  }
}
