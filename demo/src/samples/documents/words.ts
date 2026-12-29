// How the application writes what it knows, in the language on screen: money, days, how long ago,
// people, the value of a field. Every view takes its words from here.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCurrency, formatDate, formatTime } from '../../../../ui/format'
import { useNow } from '../../../../ui/now'
import { fieldKind } from './model/fields'
import { partners } from './model/partners'
import { me } from './model/people'
import { dayOf, daysBetween } from './model/time'
import type { Cents, Day, Field, Id, Moment, Person } from './model/types'
import type { Effect } from './rules/compare'

/** "Fällig 20. Jan." has its full stop already, and so has a reason that somebody wrote as a sentence. */
export const stopped = (sentence: string): string => sentence.replaceAll('..', '.')

export interface Words {
  /** Words of a sentence that stand alone: "Scanned". */
  capital(text: string): string
  money(cents: Cents): string
  day(day: Day): string
  /** "Friday" within a week, else "Jan 29", with the year when it is another one. */
  soon(day: Day): string
  /** "yesterday", "today", "Friday", "Jan 29": as near as it is, inside a sentence. */
  near(day: Day): string
  /** The same to stand alone in a cell: "Yesterday". */
  until(day: Day): string
  /** "yesterday, 15:42" */
  since(moment: Moment): string
  /** The same to stand alone in a cell: "Yesterday, 15:42". */
  when(moment: Moment): string
  /** "8 days", "today": how long it has been so. */
  lasting(moment: Moment): string
  due(day: Day): string
  late(day: Day): boolean
  /** The signed-in person is "You". */
  person(person: Pick<Person, 'id' | 'name'>): string
  /** "Henrik Aldag, you and Marta Wieczorek", inside a sentence. */
  people(people: readonly Pick<Person, 'id' | 'name'>[]): string
  /** "€736.00 more a month (+4.0%)", "6 months shorter": what a changed clause comes to. */
  effect(effect: Effect): string
  /** A value as people write it: a company's name for its id, a title for a document's. */
  value(field: Field, names?: Record<Id, string>): string
}

export function useWords(): ComputedRef<Words> {
  const { t, locale } = useI18n()
  const now = useNow('minute')
  return computed(() => {
    const lang = locale.value
    const today = dayOf(now.value.getTime())
    const noon = (day: Day): Date => new Date(`${day}T12:00`)
    const relative = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
    const word = (key: string, named: Record<string, unknown> = {}, plural = 1): string => t(`documents.words.${key}`, named, plural)
    const capital = (text: string): string => text.charAt(0).toLocaleUpperCase(lang) + text.slice(1)
    const words: Words = {
      capital,
      money: (cents) => formatCurrency(cents / 100, lang, 'EUR'),
      day: (day) => formatDate(noon(day), lang),
      soon(day) {
        const away = daysBetween(today, day)
        if (away > 0 && away < 7) return new Intl.DateTimeFormat(lang, { weekday: 'long' }).format(noon(day))
        return new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }).format(noon(day))
      },
      since(moment) {
        const day = dayOf(moment)
        const away = daysBetween(today, day)
        return word('at', { day: away > -2 ? relative.format(away, 'day') : words.soon(day), time: formatTime(moment, lang).replace(/\s/g, '\u00a0') })
      },
      near(day) {
        const away = daysBetween(today, day)
        return away > -7 && away < 2 ? relative.format(away, 'day') : words.soon(day)
      },
      until: (day) => capital(words.near(day)),
      when: (moment) => capital(words.since(moment)),
      lasting(moment) {
        const days = daysBetween(dayOf(moment), today)
        return days === 0 ? relative.format(0, 'day') : new Intl.NumberFormat(lang, { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(days)
      },
      due(day) {
        const away = daysBetween(today, day)
        if (away < 0) return word('due.late', { n: -away }, -away)
        return away === 0 ? word('due.today') : away === 1 ? word('due.tomorrow') : word('due.on', { day: words.soon(day) })
      },
      late: (day) => day < today,
      person: ({ id, name }) => (id === me ? word('you') : name),
      people: (people) => new Intl.ListFormat(lang, { type: 'conjunction' }).format(people.map(({ id, name }) => (id === me ? word('youToo') : name))),
      effect(effect) {
        if (effect.kind === 'money') {
          const share = new Intl.NumberFormat(lang, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'always' }).format(effect.share)
          return word(`effect.${effect.by > 0 ? 'more' : 'less'}${effect.monthly ? 'Monthly' : 'Money'}`, { amount: words.money(Math.abs(effect.by)), share })
        }
        const months = Math.abs(effect.months)
        const [count, unit] = months % 12 === 0 ? [months / 12, 'year'] : [months, 'month']
        const span = new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'long' }).format(count)
        return word(`effect.${effect.kind === 'later' ? (effect.months > 0 ? 'later' : 'earlier') : effect.months > 0 ? 'longer' : 'shorter'}`, { span })
      },
      value({ key, value }, names = {}) {
        const kind = fieldKind(key)
        if (kind === 'money') return words.money(Number(value))
        if (kind === 'day') return words.day(value)
        if (kind === 'document') return names[value] ?? value
        return partners.find(({ id }) => id === value)?.name ?? value
      },
    }
    return words
  })
}
